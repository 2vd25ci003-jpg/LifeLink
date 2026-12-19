package com.communityblood.registry.repository;

import com.communityblood.registry.model.BloodBank;
import com.communityblood.registry.model.FacilityType;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface BloodBankRepository extends JpaRepository<BloodBank, Long> {

    Optional<BloodBank> findFirstByEmailIgnoreCase(String email);

    Optional<BloodBank> findFirstByPhone(String phone);

    List<BloodBank> findByActiveTrue();

    List<BloodBank> findByActiveTrueAndFacilityType(FacilityType facilityType);

    List<BloodBank> findByActiveTrueAndCityContainingIgnoreCase(String city);

    List<BloodBank> findByActiveTrueAndFacilityTypeAndCityContainingIgnoreCase(FacilityType facilityType, String city);
}
