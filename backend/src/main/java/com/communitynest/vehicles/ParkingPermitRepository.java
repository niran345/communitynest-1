package com.communitynest.vehicles;

import com.communitynest.common.CommunityRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;

public interface ParkingPermitRepository extends CommunityRepository<ParkingPermit> {

    long countByCommunityIdAndUnitIdAndCreatedAtAfter(Long communityId, Long unitId, Instant after);

    List<ParkingPermit> findByCommunityIdAndPlateAndStatus(Long communityId, String plate, String status);

    long countByCommunityIdAndStatus(Long communityId, String status);

    @Modifying
    @Query("update ParkingPermit p set p.status = 'EXPIRED' where p.status = 'ACTIVE' and p.endsAt < :now")
    int expireOld(LocalDateTime now);
}
