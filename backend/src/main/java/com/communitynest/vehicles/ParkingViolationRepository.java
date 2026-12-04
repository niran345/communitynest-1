package com.communitynest.vehicles;

import com.communitynest.common.CommunityRepository;

import java.util.List;

public interface ParkingViolationRepository extends CommunityRepository<ParkingViolation> {

    List<ParkingViolation> findTop10ByCommunityIdAndPlateOrderByIdDesc(Long communityId, String plate);

    long countByCommunityIdAndStatus(Long communityId, String status);
}
