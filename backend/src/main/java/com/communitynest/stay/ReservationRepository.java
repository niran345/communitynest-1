package com.communitynest.stay;

import com.communitynest.common.CommunityRepository;

public interface ReservationRepository extends CommunityRepository<Reservation> {
    long countByCommunityIdAndStatus(Long communityId, String status);
}
