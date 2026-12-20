const profiles = {
  direct: {
    applicationUpdates: "application",
    fileAccess: "user-selected",
    signing: "platform",
  },
  "snap-store": {
    applicationUpdates: "store",
    fileAccess: "confined",
    signing: "store-assertion",
  },
};

export const DISTRIBUTION_TARGETS = Object.freeze(Object.keys(profiles));
export const DISTRIBUTION_PROFILES = Object.freeze(
  Object.fromEntries(
    Object.entries(profiles).map(([target, profile]) => [
      target,
      Object.freeze({ target, ...profile }),
    ]),
  ),
);

export function resolveDistributionTarget(value = process.env.VOICESTUDIO_DISTRIBUTION) {
  const target = typeof value === "string" && value.trim() ? value.trim() : "direct";
  if (!Object.hasOwn(DISTRIBUTION_PROFILES, target)) {
    throw new TypeError(
      `Unsupported VoiceStudioRed distribution: ${target}. Expected one of: ${DISTRIBUTION_TARGETS.join(", ")}`,
    );
  }
  return target;
}

export function distributionProfile(target = resolveDistributionTarget()) {
  return DISTRIBUTION_PROFILES[resolveDistributionTarget(target)];
}

export const DISTRIBUTION_TARGET = resolveDistributionTarget();
export const DISTRIBUTION_PROFILE = distributionProfile(DISTRIBUTION_TARGET);
