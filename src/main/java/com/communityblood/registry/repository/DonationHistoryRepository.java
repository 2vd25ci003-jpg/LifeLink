package com.communityblood.registry.repository;

import com.communityblood.registry.model.DonationHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface DonationHistoryRepository extends JpaRepository<DonationHistory, Long> {
    List<DonationHistory> findAllByOrderByDonationDateDescCreatedAtDesc();
    List<DonationHistory> findByDonorDonorIdOrderByDonationDateDescCreatedAtDesc(Long donorId);
}
