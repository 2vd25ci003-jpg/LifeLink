package com.communityblood.registry.repository;

import com.communityblood.registry.model.BloodGroup;
import com.communityblood.registry.model.EmergencyRequest;
import com.communityblood.registry.model.RequestStatus;
import com.communityblood.registry.model.Urgency;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;

public interface EmergencyRequestRepository extends JpaRepository<EmergencyRequest, Long> {

    List<EmergencyRequest> findAllByOrderByCreatedAtDesc();

    List<EmergencyRequest> findByRequestStatusOrderByCreatedAtDesc(RequestStatus requestStatus);

    List<EmergencyRequest> findByBloodGroup(BloodGroup bloodGroup);

    List<EmergencyRequest> findByMatchedDonorDonorId(Long donorId);

    long countByRequestStatus(RequestStatus requestStatus);

    long countByUrgencyAndRequestStatusIn(Urgency urgency, Collection<RequestStatus> statuses);
}
