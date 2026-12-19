package com.communityblood.registry.dto;

import com.communityblood.registry.model.BloodBank;
import com.communityblood.registry.model.FacilityType;
import java.time.LocalDateTime;

public record BloodBankResponse(
    Long bankId,
    String name,
    FacilityType facilityType,
    String address,
    String city,
    String phone,
    Double latitude,
    Double longitude,
    boolean available24x7,
    Double distanceKm,
    LocalDateTime createdAt
) {
    public static BloodBankResponse from(BloodBank bank, Double distanceKm) {
        Double rounded = distanceKm != null ? Math.round(distanceKm * 10.0) / 10.0 : null;
        return new BloodBankResponse(
            bank.getBankId(),
            bank.getName(),
            bank.getFacilityType(),
            bank.getAddress(),
            bank.getCity(),
            bank.getPhone(),
            bank.getLatitude(),
            bank.getLongitude(),
            bank.isAvailable24x7(),
            rounded,
            bank.getCreatedAt()
        );
    }
}
