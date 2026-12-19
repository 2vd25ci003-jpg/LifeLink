package com.communityblood.registry.dto;

import jakarta.validation.constraints.*;

public record DonorInput(
    @NotBlank @Size(max = 100) String fullName,
    @NotBlank @Pattern(regexp = "^[0-9+() -]{8,15}$") String mobile,
    @NotBlank String bloodGroup,
    @NotBlank @Size(max = 100) String village,
    @Email @Size(max = 100) String email,
    @AssertTrue(message = "Consent to contact is required") boolean consentToContact,
    Boolean shareLocation,
    @DecimalMin(value = "-90.0", message = "Latitude must be >= -90")
    @DecimalMax(value = "90.0", message = "Latitude must be <= 90")
    Double latitude,
    @DecimalMin(value = "-180.0", message = "Longitude must be >= -180")
    @DecimalMax(value = "180.0", message = "Longitude must be <= 180")
    Double longitude,
    Boolean active,
    @Size(min = 4, max = 64, message = "Password must be at least 4 characters") String password
) {}
