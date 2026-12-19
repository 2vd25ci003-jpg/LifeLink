package com.communityblood.registry.dto;

import jakarta.validation.constraints.*;

public record RequestInput(
    @NotBlank @Size(max = 100) String requesterName,
    @NotBlank @Pattern(regexp = "^[0-9+() -]{8,15}$") String contactNumber,
    @NotBlank String bloodGroup,
    @NotBlank @Size(max = 150) String hospitalName,
    @NotBlank @Size(max = 150) String location,
    @NotBlank String urgency,
    @Size(max = 500) String details,
    Long matchedDonorId
) {}
