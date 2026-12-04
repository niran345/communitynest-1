package com.communitynest.common;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.repository.NoRepositoryBean;

import java.util.List;
import java.util.Optional;

@NoRepositoryBean
public interface CommunityRepository<T extends CommunityEntity>
        extends JpaRepository<T, Long>, JpaSpecificationExecutor<T> {

    Page<T> findByCommunityId(Long communityId, Pageable pageable);

    List<T> findAllByCommunityId(Long communityId);

    Optional<T> findByIdAndCommunityId(Long id, Long communityId);

    long countByCommunityId(Long communityId);
}
