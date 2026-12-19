package com.communityblood.registry.controller;

import com.communityblood.registry.dto.EmergencyRequestResponse;
import com.communityblood.registry.dto.RequestInput;
import com.communityblood.registry.model.*;
import com.communityblood.registry.repository.DonorRepository;
import com.communityblood.registry.repository.EmergencyRequestRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/requests")
@CrossOrigin
public class EmergencyRequestController {

    private final EmergencyRequestRepository repository;
    private final DonorRepository donorRepository;

    public EmergencyRequestController(EmergencyRequestRepository repository, DonorRepository donorRepository) {
        this.repository = repository;
        this.donorRepository = donorRepository;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EmergencyRequestResponse create(@Valid @RequestBody RequestInput input) {
        EmergencyRequest request = new EmergencyRequest();
        applyInput(request, input);
        return EmergencyRequestResponse.from(repository.save(request));
    }

    @GetMapping("/{id}")
    public EmergencyRequestResponse getById(@PathVariable Long id) {
        EmergencyRequest request = repository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Request not found: " + id));
        return EmergencyRequestResponse.from(request);
    }

    @GetMapping
    public List<EmergencyRequestResponse> all(@RequestParam(required = false) RequestStatus status) {
        List<EmergencyRequest> list = status != null
            ? repository.findByRequestStatusOrderByCreatedAtDesc(status)
            : repository.findAllByOrderByCreatedAtDesc();
        return list.stream()
            .map(EmergencyRequestResponse::from)
            .toList();
    }

    @PutMapping("/{id}")
    public EmergencyRequestResponse update(@PathVariable Long id, @Valid @RequestBody RequestInput input) {
        EmergencyRequest request = repository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Request not found: " + id));
        applyInput(request, input);
        return EmergencyRequestResponse.from(repository.save(request));
    }

    // DEMO ONLY: protect this endpoint with administrator authentication before deployment.
    @PatchMapping("/{id}/status")
    public EmergencyRequestResponse updateStatus(@PathVariable Long id, @RequestParam RequestStatus status) {
        EmergencyRequest request = repository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Request not found: " + id));
        request.setRequestStatus(status);
        return EmergencyRequestResponse.from(repository.save(request));
    }

    @PatchMapping("/{id}/assign-donor")
    public EmergencyRequestResponse assignDonor(@PathVariable Long id, @RequestParam Long donorId) {
        EmergencyRequest request = repository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Request not found: " + id));
        Donor donor = donorRepository.findById(donorId)
            .orElseThrow(() -> new IllegalArgumentException("Donor not found: " + donorId));
        request.setMatchedDonor(donor);
        return EmergencyRequestResponse.from(repository.save(request));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        EmergencyRequest request = repository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Request not found: " + id));
        repository.delete(request);
    }

    private void applyInput(EmergencyRequest request, RequestInput input) {
        request.setRequesterName(input.requesterName().trim());
        request.setRequesterMobile(input.contactNumber().trim());
        request.setBloodGroup(BloodGroup.fromLabel(input.bloodGroup()));
        request.setHospitalName(input.hospitalName().trim());
        request.setLocation(input.location().trim());
        request.setUrgency(Urgency.valueOf(input.urgency().trim().toUpperCase()));
        request.setRequestDetails(input.details() != null && !input.details().isBlank() ? input.details().trim() : null);

        if (input.matchedDonorId() != null) {
            Donor donor = donorRepository.findById(input.matchedDonorId())
                .orElseThrow(() -> new IllegalArgumentException("Donor not found: " + input.matchedDonorId()));
            request.setMatchedDonor(donor);
        }
    }
}
