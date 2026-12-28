import xvideoCommand from '../Downloader/xvideo.js';

// Keep the legacy .xvideos command compatible with the maintained XVideos
// search/selection flow. Both commands now share the same timeout and
// validation handling in lib/xvideoSearch.js.
export default async function xvideos(context) {
  return xvideoCommand(context);
}
