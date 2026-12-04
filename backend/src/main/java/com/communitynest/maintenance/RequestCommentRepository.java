package com.communitynest.maintenance;

import com.communitynest.common.CommunityRepository;

import java.util.List;

public interface RequestCommentRepository extends CommunityRepository<RequestComment> {
    List<RequestComment> findByRequestIdOrderByIdAsc(Long requestId);
}
