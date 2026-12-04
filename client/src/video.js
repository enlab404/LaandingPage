// Converte qualquer link de vídeo em um embed
export function videoEmbed(url) {
  const u = url.trim();
  let m;
  if ((m = u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/)))
    return iframe(`https://www.youtube.com/embed/${m[1]}`);
  if ((m = u.match(/vimeo\.com\/(?:video\/)?(\d+)/))) return iframe(`https://player.vimeo.com/video/${m[1]}`);
  if ((m = u.match(/dailymotion\.com\/video\/([a-z0-9]+)|dai\.ly\/([a-z0-9]+)/i)))
    return iframe(`https://www.dailymotion.com/embed/video/${m[1] || m[2]}`);
  if ((m = u.match(/tiktok\.com\/.*\/video\/(\d+)/))) return iframe(`https://www.tiktok.com/embed/v2/${m[1]}`, '9/16');
  if ((m = u.match(/instagram\.com\/(p|reel)\/([\w-]+)/))) return iframe(`https://www.instagram.com/${m[1]}/${m[2]}/embed`, '4/5');
  if ((m = u.match(/facebook\.com\/.+\/videos\/|fb\.watch\//)))
    return iframe(`https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u)}`);
  if ((m = u.match(/twitch\.tv\/videos\/(\d+)/)))
    return iframe(`https://player.twitch.tv/?video=${m[1]}&parent=${location.hostname}`);
  if ((m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/))) return iframe(`https://drive.google.com/file/d/${m[1]}/preview`);
  if (/\.(mp4|webm|ogg|mov)(\?|$)/i.test(u) || u.startsWith('/uploads/'))
    return `<video src="${u}" controls playsinline style="width:100%;border-radius:12px;display:block"></video>`;
  if (/\.(mp3|wav|m4a)(\?|$)/i.test(u)) return `<audio src="${u}" controls style="width:100%"></audio>`;
  return iframe(u); // qualquer outro site que permita incorporação
}

const iframe = (src, ratio = '16/9') =>
  `<div class="video-embed" style="position:relative;width:100%;aspect-ratio:${ratio};">
<iframe src="${src}" style="position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:12px"
 allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>`;
