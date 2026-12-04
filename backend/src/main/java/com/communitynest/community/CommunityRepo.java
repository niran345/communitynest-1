package com.communitynest.community;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CommunityRepo extends JpaRepository<Community, Long> {
    Optional<Community> findByInviteCodeIgnoreCase(String inviteCode);
}
