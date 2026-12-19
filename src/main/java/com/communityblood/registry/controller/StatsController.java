package com.communityblood.registry.controller;

import com.communityblood.registry.model.RequestStatus;
import com.communityblood.registry.model.Urgency;
import com.communityblood.registry.repository.DonorRepository;
import com.communityblood.registry.repository.EmergencyRequestRepository;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/stats")
@CrossOrigin
public class StatsController {

    private final DonorRepository donorRepository;
    private final EmergencyRequestRepository requestRepository;

    public StatsController(DonorRepository donorRepository, EmergencyRequestRepository requestRepository) {
        this.donorRepository = donorRepository;
        this.requestRepository = requestRepository;
    }

    @GetMapping
    public Map<String, Long> getStats() {
        long activeDonors = donorRepository.countByActiveTrueAndConsentToContactTrue();
        long gpsDonors = donorRepository.countByActiveTrueAndConsentToContactTrueAndShareLocationTrue();
        long pendingRequests = requestRepository.countByRequestStatus(RequestStatus.PENDING);
        long criticalRequests = requestRepository.countByUrgencyAndRequestStatusIn(
            Urgency.CRITICAL,
            List.of(RequestStatus.PENDING, RequestStatus.CONTACTED)
        );
        long fulfilledRequests = requestRepository.countByRequestStatus(RequestStatus.FULFILLED);

        return Map.of(
            "activeDonors", activeDonors,
            "gpsDonors", gpsDonors,
            "pendingRequests", pendingRequests,
            "criticalRequests", criticalRequests,
            "fulfilledRequests", fulfilledRequests
        );
    }
}
