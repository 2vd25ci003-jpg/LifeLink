package com.communityblood.registry.controller;

import com.communityblood.registry.dto.DonationInput;
import com.communityblood.registry.dto.DonationResponse;
import com.communityblood.registry.model.BloodGroup;
import com.communityblood.registry.model.DonationHistory;
import com.communityblood.registry.model.Donor;
import com.communityblood.registry.repository.DonationHistoryRepository;
import com.communityblood.registry.repository.DonorRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/donations")
@CrossOrigin
public class DonationController {

    private final DonationHistoryRepository repository;
    private final DonorRepository donorRepository;

    public DonationController(DonationHistoryRepository repository, DonorRepository donorRepository) {
        this.repository = repository;
        this.donorRepository = donorRepository;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public DonationResponse record(@Valid @RequestBody DonationInput input) {
        DonationHistory record = new DonationHistory();
        if (input.donorId() != null) {
            Donor donor = donorRepository.findById(input.donorId())
                .orElseThrow(() -> new IllegalArgumentException("Donor not found: " + input.donorId()));
            record.setDonor(donor);
        }
        record.setDonorName(input.donorName().trim());
        record.setBloodGroup(BloodGroup.fromLabel(input.bloodGroup()));
        record.setUnitsMl(input.unitsMl());
        record.setHospitalName(input.hospitalName().trim());
        record.setCity(input.city().trim());
        record.setDonationDate(input.donationDate() != null ? input.donationDate() : LocalDate.now());
        record.setNotes(input.notes() != null && !input.notes().isBlank() ? input.notes().trim() : null);

        String code = "LL-" + record.getDonationDate().getYear() + "-"
            + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        record.setCertificateCode(code);

        return DonationResponse.from(repository.save(record));
    }

    @GetMapping
    public List<DonationResponse> list(@RequestParam(required = false) Long donorId) {
        List<DonationHistory> rows = donorId != null
            ? repository.findByDonorDonorIdOrderByDonationDateDescCreatedAtDesc(donorId)
            : repository.findAllByOrderByDonationDateDescCreatedAtDesc();
        return rows.stream().map(DonationResponse::from).toList();
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        DonationHistory record = repository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Donation record not found: " + id));
        repository.delete(record);
    }
}
