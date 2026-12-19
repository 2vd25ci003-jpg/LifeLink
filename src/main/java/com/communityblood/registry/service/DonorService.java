package com.communityblood.registry.service;

import com.communityblood.registry.dto.DonorInput;
import com.communityblood.registry.dto.DonorResponse;
import com.communityblood.registry.dto.NearbyDonorResponse;
import com.communityblood.registry.model.BloodGroup;
import com.communityblood.registry.model.DonationHistory;
import com.communityblood.registry.model.Donor;
import com.communityblood.registry.model.EmergencyRequest;
import com.communityblood.registry.repository.DonationHistoryRepository;
import com.communityblood.registry.repository.DonorRepository;
import com.communityblood.registry.repository.EmergencyRequestRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;

@Service
public class DonorService {

    private static final double EARTH_RADIUS_KM = 6371.0;

    private final DonorRepository donorRepository;
    private final EmergencyRequestRepository requestRepository;
    private final DonationHistoryRepository donationRepository;
    private final AuthService authService;

    public DonorService(
        DonorRepository donorRepository,
        EmergencyRequestRepository requestRepository,
        DonationHistoryRepository donationRepository,
        AuthService authService
    ) {
        this.donorRepository = donorRepository;
        this.requestRepository = requestRepository;
        this.donationRepository = donationRepository;
        this.authService = authService;
    }

    @Transactional
    public DonorResponse register(DonorInput input) {
        Donor donor = new Donor();
        applyInput(donor, input);
        return DonorResponse.from(donorRepository.save(donor));
    }

    @Transactional(readOnly = true)
    public DonorResponse getById(Long id) {
        Donor donor = donorRepository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Donor not found: " + id));
        return DonorResponse.from(donor);
    }

    @Transactional(readOnly = true)
    public List<DonorResponse> search(String bloodGroup, String village, boolean includeCompatible) {
        boolean hasGroup = bloodGroup != null && !bloodGroup.isBlank();
        boolean hasVillage = village != null && !village.isBlank();

        List<BloodGroup> targetGroups = null;
        if (hasGroup) {
            BloodGroup group = BloodGroup.fromLabel(bloodGroup);
            targetGroups = includeCompatible ? group.compatibleDonorGroups() : List.of(group);
        }

        List<Donor> donors;
        if (hasGroup && hasVillage) {
            donors = donorRepository.findByActiveTrueAndConsentToContactTrueAndBloodGroupInAndVillageContainingIgnoreCase(
                targetGroups, village.trim());
        } else if (hasGroup) {
            donors = donorRepository.findByActiveTrueAndConsentToContactTrueAndBloodGroupIn(targetGroups);
        } else if (hasVillage) {
            donors = donorRepository.findByActiveTrueAndConsentToContactTrueAndVillageContainingIgnoreCase(
                village.trim());
        } else {
            donors = donorRepository.findByActiveTrueAndConsentToContactTrue();
        }
        return donors.stream().map(DonorResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<NearbyDonorResponse> findNearby(
        double latitude,
        double longitude,
        double radiusKm,
        String bloodGroup,
        boolean includeCompatible
    ) {
        if (latitude < -90.0 || latitude > 90.0) {
            throw new IllegalArgumentException("Latitude must be between -90 and 90");
        }
        if (longitude < -180.0 || longitude > 180.0) {
            throw new IllegalArgumentException("Longitude must be between -180 and 180");
        }
        if (radiusKm <= 0) {
            throw new IllegalArgumentException("Radius must be greater than 0");
        }

        List<Donor> candidates;
        if (bloodGroup != null && !bloodGroup.isBlank()) {
            BloodGroup group = BloodGroup.fromLabel(bloodGroup);
            List<BloodGroup> targetGroups = includeCompatible ? group.compatibleDonorGroups() : List.of(group);
            candidates = donorRepository
                .findByActiveTrueAndConsentToContactTrueAndShareLocationTrueAndBloodGroupInAndLatitudeIsNotNullAndLongitudeIsNotNull(
                    targetGroups);
        } else {
            candidates = donorRepository
                .findByActiveTrueAndConsentToContactTrueAndShareLocationTrueAndLatitudeIsNotNullAndLongitudeIsNotNull();
        }

        return candidates.stream()
            .map(donor -> new DonorDistance(donor, haversineKm(latitude, longitude, donor.getLatitude(), donor.getLongitude())))
            .filter(entry -> entry.distanceKm() <= radiusKm)
            .sorted(Comparator.comparingDouble(DonorDistance::distanceKm))
            .map(entry -> NearbyDonorResponse.from(entry.donor(), entry.distanceKm()))
            .toList();
    }

    @Transactional
    public DonorResponse update(Long id, DonorInput input) {
        Donor donor = donorRepository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Donor not found: " + id));
        applyInput(donor, input);
        return DonorResponse.from(donorRepository.save(donor));
    }

    @Transactional
    public DonorResponse setAvailability(Long id, boolean active) {
        Donor donor = donorRepository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Donor not found: " + id));
        donor.setActive(active);
        return DonorResponse.from(donorRepository.save(donor));
    }

    @Transactional
    public void delete(Long id) {
        Donor donor = donorRepository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Donor not found: " + id));
        List<EmergencyRequest> linkedRequests = requestRepository.findByMatchedDonorDonorId(id);
        for (EmergencyRequest req : linkedRequests) {
            req.setMatchedDonor(null);
        }
        requestRepository.saveAll(linkedRequests);

        List<DonationHistory> linkedDonations = donationRepository.findByDonorDonorIdOrderByDonationDateDescCreatedAtDesc(id);
        for (DonationHistory dh : linkedDonations) {
            dh.setDonor(null);
        }
        donationRepository.saveAll(linkedDonations);

        donorRepository.delete(donor);
    }

    private void applyInput(Donor donor, DonorInput input) {
        donor.setFullName(input.fullName().trim());
        donor.setMobile(input.mobile().trim());
        donor.setBloodGroup(BloodGroup.fromLabel(input.bloodGroup()));
        donor.setVillage(input.village().trim());
        donor.setEmail(input.email() != null && !input.email().isBlank() ? input.email().trim() : null);
        donor.setConsentToContact(input.consentToContact());
        if (input.active() != null) {
            donor.setActive(input.active());
        }
        if (input.password() != null && !input.password().isBlank()) {
            donor.setPasswordHash(authService.hashPassword(input.password()));
        }

        boolean shareLocation = Boolean.TRUE.equals(input.shareLocation());
        if (shareLocation) {
            if (input.latitude() == null || input.longitude() == null) {
                throw new IllegalArgumentException("Latitude and longitude are required when shareLocation is enabled");
            }
            donor.setShareLocation(true);
            donor.setLatitude(input.latitude());
            donor.setLongitude(input.longitude());
        } else {
            donor.setShareLocation(false);
            donor.setLatitude(null);
            donor.setLongitude(null);
        }
    }

    public static double haversineKm(double lat1, double lon1, double lat2, double lon2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
            + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
            * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return EARTH_RADIUS_KM * c;
    }

    private record DonorDistance(Donor donor, double distanceKm) {}
}
