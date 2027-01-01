import { HOSTS, VOICES, voiceById } from "./config";

/**
 * The packet's host record, assembled in one place so the submission
 * route, the review step and the local checks all read the same shape.
 *
 * Renameable hosts (Glenn, Jan 1, 2027): a member can rename a preset
 * host for a tour — Maya can perform as "Lisa". The packet therefore
 * carries:
 * - avatarName / displayName: the name the host performs under for
 *   this tour (the member's name when given, else the preset's name);
 * - presetName: the preset's own name, kept so production knows which
 *   avatar and which matched voice sit behind the display name;
 * - voiceMatchedHostId / voiceMatchedHostName: when the chosen voice
 *   is the selected preset's own matched voice, the PRESET it belongs
 *   to — the voice follows the preset, never the rename.
 */
export interface PacketHostInput {
  avatarKind: string;
  avatarId: string;
  voiceKind: string;
  voiceId: string;
  displayName?: string;
  rightsConfirmed: boolean;
  customAvatarName: string | null;
  customVoiceName: string | null;
}

export function buildPacketHost(input: PacketHostInput) {
  const preset = input.avatarKind === "preset"
    ? (HOSTS.find((h) => h.id === input.avatarId) ?? null)
    : null;
  const presetName = preset?.name ?? null;
  const displayName = (input.displayName ?? "").trim();
  const voice = input.voiceKind === "preset" ? voiceById(input.voiceId) : undefined;
  const matched = Boolean(
    preset && voice && voice.hostId === preset.id,
  );
  return {
    avatarKind: input.avatarKind,
    avatarId: input.avatarKind === "preset" ? input.avatarId : null,
    avatarName:
      input.avatarKind === "preset"
        ? displayName || presetName || ""
        : displayName || "Your photo",
    displayName: displayName || null,
    presetName,
    voiceKind: input.voiceKind,
    voiceId: input.voiceKind === "preset" ? input.voiceId : null,
    voiceName:
      input.voiceKind === "preset"
        ? (VOICES.find((v) => v.id === input.voiceId)?.name ?? "")
        : "Your voice",
    customAvatarName: input.customAvatarName,
    customVoiceName: input.customVoiceName,
    rightsConfirmed: Boolean(input.rightsConfirmed),
    voiceMatchedHostId: matched ? preset!.id : null,
    voiceMatchedHostName: matched ? presetName : null,
  };
}

/** Plain-English host line for emails and summaries: the performing
    name first, with the preset named when it differs. */
export function hostPerformingLine(host: {
  avatarName?: string;
  displayName?: string | null;
  presetName?: string | null;
  voiceMatchedHostName?: string | null;
}): string {
  const name = host.displayName || host.avatarName || "";
  if (!name) return "";
  if (host.presetName && host.displayName && host.displayName !== host.presetName) {
    return host.voiceMatchedHostName
      ? `${name} (preset ${host.presetName}, with ${host.presetName}'s matched voice)`
      : `${name} (preset ${host.presetName})`;
  }
  return host.voiceMatchedHostName ? `${name} (own matched voice)` : name;
}
