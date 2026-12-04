package com.communitynest.visitors;

import com.communitynest.common.CommunityRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface VisitorPassRepository extends CommunityRepository<VisitorPass> {

    Optional<VisitorPass> findByToken(String token);

    List<VisitorPass> findTop5ByCommunityIdAndOwnerUserIdAndStatusOrderByValidFromAsc(Long communityId, Long ownerUserId, String status);

    List<VisitorPass> findByCommunityIdAndVehiclePlateAndStatus(Long communityId, String plate, String status);

    @Modifying
    @Query("update VisitorPass p set p.status = 'EXPIRED' where p.status = 'ACTIVE' and p.validTo < :now and p.type <> 'PERMANENT'")
    int expireOld(LocalDateTime now);
}
