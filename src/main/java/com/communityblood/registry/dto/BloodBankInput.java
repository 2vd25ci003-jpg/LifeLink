package com.communityblood.registry.dto;

import jakarta.validation.constraints.*;

public record BloodBankInput(
    @NotBlank @Size(max = 150) String name,
    @NotBlank String facilityType,
    @NotBlank @Size(max = 250) String address,
    @NotBlank @Size(max = 100) String city,
    @NotBlank @Pattern(regexp = "^[0-9+() -]{7,20}$") String phone,
    @NotNull @DecimalMin("-90.0") @DecimalMax("90.0") Double latitude,
    @NotNull @DecimalMin("-180.0") @DecimalMax("180.0") Double longitude,
    Boolean available24x7
) {}
