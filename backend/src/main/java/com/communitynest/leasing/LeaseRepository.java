package com.communitynest.leasing;

import com.communitynest.common.CommunityRepository;

public interface LeaseRepository extends CommunityRepository<Lease> {
    long countByCommunityIdAndStatus(Long communityId, String status);
}
