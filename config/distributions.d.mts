export type DistributionTarget = "direct" | "snap-store";

export type ApplicationUpdateOwner = "application" | "store";
export type FileAccessPolicy = "user-selected" | "confined";
export type SigningPolicy = "platform" | "store-assertion";

export interface DistributionProfile {
  readonly target: DistributionTarget;
  readonly applicationUpdates: ApplicationUpdateOwner;
  readonly fileAccess: FileAccessPolicy;
  readonly signing: SigningPolicy;
}

export const DISTRIBUTION_TARGETS: readonly DistributionTarget[];
export const DISTRIBUTION_PROFILES: Readonly<Record<DistributionTarget, DistributionProfile>>;
export const DISTRIBUTION_TARGET: DistributionTarget;
export const DISTRIBUTION_PROFILE: DistributionProfile;
export function resolveDistributionTarget(value?: unknown): DistributionTarget;
export function distributionProfile(target?: unknown): DistributionProfile;
