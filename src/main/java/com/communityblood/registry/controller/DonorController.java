package com.communityblood.registry.controller;

import com.communityblood.registry.dto.DonorInput;
import com.communityblood.registry.dto.DonorResponse;
import com.communityblood.registry.dto.NearbyDonorResponse;
import com.communityblood.registry.service.DonorService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/donors")
@CrossOrigin
public class DonorController {

    private final DonorService donorService;

    public DonorController(DonorService donorService) {
        this.donorService = donorService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public DonorResponse register(@Valid @RequestBody DonorInput input) {
        return donorService.register(input);
    }

    @GetMapping
    public List<DonorResponse> search(
        @RequestParam(required = false) String bloodGroup,
        @RequestParam(required = false) String village,
        @RequestParam(defaultValue = "false") boolean includeCompatible) {
        return donorService.search(bloodGroup, village, includeCompatible);
    }

    @GetMapping("/nearby")
    public List<NearbyDonorResponse> findNearby(
        @RequestParam double latitude,
        @RequestParam double longitude,
        @RequestParam(defaultValue = "10") double radiusKm,
        @RequestParam(required = false) String bloodGroup,
        @RequestParam(defaultValue = "false") boolean includeCompatible) {
        return donorService.findNearby(latitude, longitude, radiusKm, bloodGroup, includeCompatible);
    }

    @GetMapping("/{id}")
    public DonorResponse getById(@PathVariable Long id) {
        return donorService.getById(id);
    }

    @PutMapping("/{id}")
    public DonorResponse update(@PathVariable Long id, @Valid @RequestBody DonorInput input) {
        return donorService.update(id, input);
    }

    @PatchMapping("/{id}/availability")
    public DonorResponse updateAvailability(@PathVariable Long id, @RequestParam boolean active) {
        return donorService.setAvailability(id, active);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        donorService.delete(id);
    }
}
