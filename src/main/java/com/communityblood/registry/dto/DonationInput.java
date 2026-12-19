package com.communityblood.registry.dto;

import jakarta.validation.constraints.*;
import java.time.LocalDate;

public record DonationInput(
    Long donorId,
    @NotBlank @Size(max = 100) String donorName,
    @NotBlank String bloodGroup,
    @NotNull @Min(100) @Max(1000) Integer unitsMl,
    @NotBlank @Size(max = 150) String hospitalName,
    @NotBlank @Size(max = 100) String city,
    LocalDate donationDate,
    @Size(max = 300) String notes
) {}
