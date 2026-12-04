package com.communitynest.auth;

import com.communitynest.common.CommunityRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends CommunityRepository<User> {

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    List<User> findByCommunityIdAndUnitId(Long communityId, Long unitId);

    List<User> findByCommunityIdAndActiveTrue(Long communityId);

    List<User> findByCommunityIdAndRoleIn(Long communityId, List<Role> roles);

    @Query("""
            select u from User u
            where u.communityId = :cid and u.active = true
              and (:q is null or lower(concat(u.firstName, ' ', u.lastName)) like lower(concat('%', :q, '%'))
                   or lower(u.email) like lower(concat('%', :q, '%')))
            """)
    Page<User> search(@Param("cid") Long communityId, @Param("q") String q, Pageable pageable);

    @Query("select u from User u where u.communityId = :cid and u.active = true and u.directoryOptIn = true and u.role = com.communitynest.auth.Role.RESIDENT")
    Page<User> directory(@Param("cid") Long communityId, Pageable pageable);
}
