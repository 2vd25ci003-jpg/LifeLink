package com.communityblood.registry.controller;

import com.communityblood.registry.dto.BloodBankInput;
import com.communityblood.registry.dto.BloodBankResponse;
import com.communityblood.registry.model.BloodBank;
import com.communityblood.registry.model.FacilityType;
import com.communityblood.registry.repository.BloodBankRepository;
import com.communityblood.registry.service.DonorService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.Comparator;
import java.util.List;

@RestController
@RequestMapping("/api/blood-banks")
@CrossOrigin
public class BloodBankController {

    private final BloodBankRepository repository;

    public BloodBankController(BloodBankRepository repository) {
        this.repository = repository;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BloodBankResponse create(@Valid @RequestBody BloodBankInput input) {
        BloodBank bank = new BloodBank();
        bank.setName(input.name().trim());
        bank.setFacilityType(parseType(input.facilityType()));
        bank.setAddress(input.address().trim());
        bank.setCity(input.city().trim());
        bank.setPhone(input.phone().trim());
        bank.setLatitude(input.latitude());
        bank.setLongitude(input.longitude());
        bank.setAvailable24x7(input.available24x7() == null || input.available24x7());
        return BloodBankResponse.from(repository.save(bank), null);
    }

    @GetMapping
    public List<BloodBankResponse> list(
        @RequestParam(required = false) String type,
        @RequestParam(required = false) String city
    ) {
        boolean hasType = type != null && !type.isBlank();
        boolean hasCity = city != null && !city.isBlank();
        List<BloodBank> items;
        if (hasType && hasCity) {
            items = repository.findByActiveTrueAndFacilityTypeAndCityContainingIgnoreCase(parseType(type), city.trim());
        } else if (hasType) {
            items = repository.findByActiveTrueAndFacilityType(parseType(type));
        } else if (hasCity) {
            items = repository.findByActiveTrueAndCityContainingIgnoreCase(city.trim());
        } else {
            items = repository.findByActiveTrue();
        }
        return items.stream().map(b -> BloodBankResponse.from(b, null)).toList();
    }

    @GetMapping("/nearby")
    public List<BloodBankResponse> nearby(
        @RequestParam double latitude,
        @RequestParam double longitude,
        @RequestParam(defaultValue = "25") double radiusKm,
        @RequestParam(required = false) String type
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

        List<BloodBank> candidates = (type != null && !type.isBlank())
            ? repository.findByActiveTrueAndFacilityType(parseType(type))
            : repository.findByActiveTrue();

        return candidates.stream()
            .map(b -> new BankDistance(b, DonorService.haversineKm(latitude, longitude, b.getLatitude(), b.getLongitude())))
            .filter(e -> e.distanceKm() <= radiusKm)
            .sorted(Comparator.comparingDouble(BankDistance::distanceKm))
            .map(e -> BloodBankResponse.from(e.bank(), e.distanceKm()))
            .toList();
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        BloodBank bank = repository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Blood bank or hospital not found: " + id));
        repository.delete(bank);
    }

    private FacilityType parseType(String value) {
        try {
            return FacilityType.valueOf(value.trim().toUpperCase());
        } catch (Exception ex) {
            throw new IllegalArgumentException("Facility type must be BLOOD_BANK or HOSPITAL");
        }
    }

    private record BankDistance(BloodBank bank, double distanceKm) {}
}
