package com.communitynest.auth;

/** What the API knows about the caller, taken from the signed JWT. */
public record AuthPrincipal(Long userId, Long communityId, Role role, String email, Long unitId) {
}
