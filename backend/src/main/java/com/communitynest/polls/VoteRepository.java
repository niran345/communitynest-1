package com.communitynest.polls;

import com.communitynest.common.CommunityRepository;

import java.util.List;

public interface VoteRepository extends CommunityRepository<Vote> {
    boolean existsByPollIdAndUnitId(Long pollId, Long unitId);

    boolean existsByPollIdAndUserId(Long pollId, Long userId);

    List<Vote> findByPollId(Long pollId);
}
