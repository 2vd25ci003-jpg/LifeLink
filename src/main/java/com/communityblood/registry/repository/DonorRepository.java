package com.communityblood.registry.repository;

import com.communityblood.registry.model.BloodGroup;
import com.communityblood.registry.model.Donor;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface DonorRepository extends JpaRepository<Donor, Long> {

    Optional<Donor> findFirstByMobile(String mobile);

    Optional<Donor> findFirstByEmailIgnoreCase(String email);

    List<Donor> findByActiveTrueAndConsentToContactTrueAndBloodGroupInAndVillageContainingIgnoreCase(
        Collection<BloodGroup> bloodGroups, String village);

    List<Donor> findByActiveTrueAndConsentToContactTrueAndBloodGroupIn(Collection<BloodGroup> bloodGroups);

    List<Donor> findByActiveTrueAndConsentToContactTrueAndVillageContainingIgnoreCase(String village);

    List<Donor> findByActiveTrueAndConsentToContactTrue();

    List<Donor> findByActiveTrueAndConsentToContactTrueAndShareLocationTrueAndLatitudeIsNotNullAndLongitudeIsNotNull();

    List<Donor> findByActiveTrueAndConsentToContactTrueAndShareLocationTrueAndBloodGroupInAndLatitudeIsNotNullAndLongitudeIsNotNull(
        Collection<BloodGroup> bloodGroups);

    long countByActiveTrueAndConsentToContactTrue();

    long countByActiveTrueAndConsentToContactTrueAndShareLocationTrue();
}
