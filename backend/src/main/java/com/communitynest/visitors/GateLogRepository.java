package com.communitynest.visitors;

import com.communitynest.common.CommunityRepository;

import java.time.Instant;

public interface GateLogRepository extends CommunityRepository<GateLog> {
    long countByCommunityIdAndDirectionAndCreatedAtAfter(Long communityId, String direction, Instant after);
}
