export function sharePreview(share,today) {
  return share && !share.revoked && today<share.expires ? share.records : [];
}
