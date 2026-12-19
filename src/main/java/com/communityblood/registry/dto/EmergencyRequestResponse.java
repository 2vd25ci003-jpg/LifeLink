package com.communityblood.registry.dto;

import com.communityblood.registry.model.BloodGroup;
import com.communityblood.registry.model.EmergencyRequest;
import com.communityblood.registry.model.RequestStatus;
import com.communityblood.registry.model.Urgency;
import java.time.LocalDateTime;

public record EmergencyRequestResponse(
    Long id,
    Long requestId,
    String requesterName,
    String requesterMobile,
    BloodGroup bloodGroup,
    String hospitalName,
    String location,
    Urgency urgency,
    String requestDetails,
    RequestStatus status,
    RequestStatus requestStatus,
    Long matchedDonorId,
    LocalDateTime createdAt
) {
    public static EmergencyRequestResponse from(EmergencyRequest req) {
        Long donorId = req.getMatchedDonor() != null ? req.getMatchedDonor().getDonorId() : null;
        return new EmergencyRequestResponse(
            req.getRequestId(),
            req.getRequestId(),
            req.getRequesterName(),
            req.getRequesterMobile(),
            req.getBloodGroup(),
            req.getHospitalName(),
            req.getLocation(),
            req.getUrgency(),
            req.getRequestDetails(),
            req.getRequestStatus(),
            req.getRequestStatus(),
            donorId,
            req.getCreatedAt()
        );
    }
}
