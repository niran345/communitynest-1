package com.communitynest.maintenance;

import com.communitynest.common.CommunityRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;

public interface MaintenanceRequestRepository extends CommunityRepository<MaintenanceRequest> {

    List<MaintenanceRequest> findByCommunityIdAndOwnerUserIdAndStatusNotIn(Long communityId, Long ownerUserId, Collection<String> statuses);

    long countByCommunityIdAndStatusNotIn(Long communityId, Collection<String> statuses);

    long countByCommunityIdAndPriorityAndStatusNotIn(Long communityId, String priority, Collection<String> statuses);

    @Query("select r.category, count(r) from MaintenanceRequest r where r.communityId = :cid and r.status not in ('RESOLVED','CLOSED') group by r.category")
    List<Object[]> openByCategory(Long cid);
}
