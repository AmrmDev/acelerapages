export type SocialNetwork = 'instagram' | 'linkedin' | 'github';

/** Mirrors the handle rules in domain/user.go. Only the handle is stored; the link is built here. */
export const SOCIAL_NETWORKS: { key: SocialNetwork; label: string; baseUrl: string; urlPrefix: RegExp; pattern: RegExp }[] = [
  {
    key: 'instagram',
    label: 'Instagram',
    baseUrl: 'https://www.instagram.com/',
    urlPrefix: /^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i,
    pattern: /^[A-Za-z0-9._]{1,30}$/,
  },
  {
    key: 'linkedin',
    label: 'LinkedIn',
    baseUrl: 'https://www.linkedin.com/in/',
    urlPrefix: /^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\//i,
    pattern: /^[\p{L}\p{N}_%-]{1,100}$/u,
  },
  {
    key: 'github',
    label: 'GitHub',
    baseUrl: 'https://github.com/',
    urlPrefix: /^(?:https?:\/\/)?(?:www\.)?github\.com\//i,
    pattern: /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/,
  },
];

/** Accepts "ana", "@ana" or the pasted profile link and returns the handle. */
export function toHandle(network: SocialNetwork, input: string): string {
  const value = input.trim();
  const { urlPrefix } = SOCIAL_NETWORKS.find((n) => n.key === network)!;
  if (urlPrefix.test(value)) return value.replace(urlPrefix, '').split(/[/?#]/)[0]!;
  return value.replace(/^@/, '');
}

export function isValidHandle(network: SocialNetwork, handle: string): boolean {
  return handle === '' || SOCIAL_NETWORKS.find((n) => n.key === network)!.pattern.test(handle);
}
