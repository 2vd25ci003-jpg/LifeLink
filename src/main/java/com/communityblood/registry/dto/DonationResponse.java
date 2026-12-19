package com.communityblood.registry.dto;

import com.communityblood.registry.model.BloodGroup;
import com.communityblood.registry.model.DonationHistory;
import java.time.LocalDate;

public record DonationResponse(
    Long donationId,
    Long donorId,
    String donorName,
    BloodGroup bloodGroup,
    Integer unitsMl,
    String hospitalName,
    String city,
    LocalDate donationDate,
    String certificateCode,
    String notes
) {
    public static DonationResponse from(DonationHistory d) {
        return new DonationResponse(
            d.getDonationId(),
            d.getDonor() != null ? d.getDonor().getDonorId() : null,
            d.getDonorName(),
            d.getBloodGroup(),
            d.getUnitsMl(),
            d.getHospitalName(),
            d.getCity(),
            d.getDonationDate(),
            d.getCertificateCode(),
            d.getNotes()
        );
    }
}
