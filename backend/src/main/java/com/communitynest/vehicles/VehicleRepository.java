package com.communitynest.vehicles;

import com.communitynest.common.CommunityRepository;

import java.util.List;
import java.util.Optional;

public interface VehicleRepository extends CommunityRepository<Vehicle> {

    boolean existsByCommunityIdAndPlateAndStatusNot(Long communityId, String plate, String status);

    long countByCommunityIdAndUnitIdAndStatus(Long communityId, Long unitId, String status);

    Optional<Vehicle> findFirstByCommunityIdAndPlateAndStatus(Long communityId, String plate, String status);

    List<Vehicle> findByCommunityIdAndPlate(Long communityId, String plate);

    List<Vehicle> findByCommunityIdAndUnitId(Long communityId, Long unitId);

    List<Vehicle> findByCommunityIdAndPlateStartingWith(Long communityId, String platePrefix);
}
