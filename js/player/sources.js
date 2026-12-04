// 음악 주소를 분석해 어떤 방식으로 재생할지 결정한다.
//   youtube     : YouTube IFrame Player API (공식 임베드)
//   audio       : <audio> 로 직접 재생 (업로드한 파일, MP3 주소)
//   unsupported : 전곡 임베드 재생이 불가능한 서비스
//   invalid     : 알 수 없는 형식
const AUDIO_EXT = /\.(mp3|m4a|aac|wav|ogg|oga|flac)(\?|#|$)/i;

const BLOCKED = [
  [/spotify\.com/i, 'Spotify', '로그인한 사용자만 전곡을 들을 수 있고, 외부 사이트에서는 30초 미리듣기만 가능해요'],
  [/music\.apple\.com/i, 'Apple Music', '구독자 로그인이 필요해 외부 사이트에서 전곡 재생을 할 수 없어요'],
  [/melon\.com/i, '멜론', '외부 사이트 재생(임베드)을 지원하지 않아요'],
  [/genie\.co\.kr/i, '지니', '외부 사이트 재생(임베드)을 지원하지 않아요'],
  [/bugs\.co\.kr/i, '벅스', '외부 사이트 재생(임베드)을 지원하지 않아요'],
  [/(vibe\.naver\.com|music\.naver\.com)/i, 'VIBE', '외부 사이트 재생(임베드)을 지원하지 않아요'],
  [/music-flo\.com|flomuz/i, 'FLO', '외부 사이트 재생(임베드)을 지원하지 않아요'],
  [/soundcloud\.com/i, 'SoundCloud', '아직 지원하지 않는 서비스예요'],
];

export function youtubeId(url) {
  const m = url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/i);
  return m ? m[1] : null;
}

export function parseSource(raw) {
  const url = (raw || '').trim();
  if (!url) return { kind: 'empty' };
  if (url.startsWith('media:')) return { kind: 'audio', ref: url, label: '내 음악 파일' };

  const yt = youtubeId(url);
  if (yt) return { kind: 'youtube', id: yt, label: 'YouTube' };

  for (const [re, name, why] of BLOCKED) {
    if (re.test(url)) {
      return { kind: 'unsupported', service: name, reason: `${name} 링크는 ${why}. YouTube 링크나 MP3 파일을 사용해 주세요.` };
    }
  }

  if (/^https?:\/\//i.test(url)) {
    return AUDIO_EXT.test(url)
      ? { kind: 'audio', url, label: 'MP3 주소' }
      : { kind: 'audio', url, label: '오디오 주소 (재생 시 확인)', uncertain: true };
  }
  if (!url.includes(':') && AUDIO_EXT.test(url)) return { kind: 'audio', url, label: '사이트 폴더의 음악 파일' };

  return { kind: 'invalid', reason: '인식할 수 없는 주소예요. YouTube 링크나 MP3 주소를 넣어 주세요.' };
}
