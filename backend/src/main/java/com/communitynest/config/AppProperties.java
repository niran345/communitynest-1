package com.communitynest.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        String name,
        Jwt jwt,
        List<String> corsOrigins,
        boolean seedDemo,
        String publicUrl,
        Stripe stripe,
        Aws aws,
        Storage storage,
        Billing billing) {

    public record Jwt(String secret, long accessTtlMinutes, long refreshTtlDays) {}
    public record Stripe(String secretKey, String webhookSecret, String currency) {}
    public record Aws(String region, String s3Bucket, String sesFrom, boolean snsEnabled,
                      String snsAndroidAppArn, String snsIosAppArn) {}
    public record Storage(String localDir) {}
    public record Billing(long lateFeeCents, int graceDays) {}
}
