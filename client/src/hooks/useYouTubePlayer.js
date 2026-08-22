import { useCallback, useEffect, useRef, useState } from 'react';

export function useYouTubePlayer({ enabled, videoId, onPlay, onPause, onError, applyRemoteState }) {
  const containerRef = useRef(null);
  const playerRef = useRef(null);
  const syncingRef = useRef(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const loadApi = useCallback(() => {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (window.__youtubeApiPromise) return window.__youtubeApiPromise;
    window.__youtubeApiPromise = new Promise((resolve) => {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { previous?.(); resolve(window.YT); };
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.body.appendChild(script);
    });
    return window.__youtubeApiPromise;
  }, []);

  const applyState = useCallback((nextState) => {
    if (!playerRef.current || !nextState?.videoId) return;
    syncingRef.current = true;
    try {
      const currentVideo = playerRef.current.getVideoData?.()?.video_id;
      if (currentVideo !== nextState.videoId) {
        playerRef.current.loadVideoById({ videoId: nextState.videoId, startSeconds: nextState.currentTime || 0 });
      } else {
        const local = playerRef.current.getCurrentTime?.() || 0;
        if (Math.abs(local - (nextState.currentTime || 0)) > 1.25) playerRef.current.seekTo(nextState.currentTime || 0, true);
        if (nextState.playState === 'playing') playerRef.current.playVideo();
        else playerRef.current.pauseVideo();
      }
    } finally {
      window.setTimeout(() => { syncingRef.current = false; }, 350);
    }
  }, []);

  useEffect(() => { applyRemoteState.current = applyState; }, [applyRemoteState, applyState]);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    loadApi().then(() => {
      if (cancelled || !containerRef.current || playerRef.current) return;
      playerRef.current = new window.YT.Player(containerRef.current, {
        width: '100%', height: '100%', videoId: videoId || undefined,
        playerVars: { autoplay: 0, controls: 0, rel: 0, modestbranding: 1, playsinline: 1 },
        events: {
          onReady: (event) => setDuration(event.target.getDuration?.() || 0),
          onStateChange: (event) => {
            if (syncingRef.current) return;
            if (event.data === window.YT.PlayerState.PLAYING) onPlay?.();
            if (event.data === window.YT.PlayerState.PAUSED) onPause?.();
          },
          onError: () => onError?.('YouTube could not load this video. Try another public video.')
        }
      });
    });
    return () => { cancelled = true; };
  }, [enabled, loadApi, onError, onPause, onPlay, videoId]);

  useEffect(() => {
    if (!enabled) return undefined;
    const timer = window.setInterval(() => {
      const player = playerRef.current;
      if (!player?.getCurrentTime) return;
      setCurrentTime(player.getCurrentTime() || 0);
      setDuration(player.getDuration?.() || 0);
    }, 250);
    return () => window.clearInterval(timer);
  }, [enabled]);

  useEffect(() => {
    if (playerRef.current && videoId) applyState({ videoId, playState: 'paused', currentTime: 0 });
  }, [videoId, applyState]);

  const seekLocal = useCallback((time) => {
    if (!playerRef.current) return;
    syncingRef.current = true;
    playerRef.current.seekTo(Number(time), true);
    setCurrentTime(Number(time));
    window.setTimeout(() => { syncingRef.current = false; }, 350);
  }, []);

  const destroy = useCallback(() => {
    playerRef.current?.destroy?.();
    playerRef.current = null;
  }, []);

  return { containerRef, playerRef, currentTime, setCurrentTime, duration, seekLocal, applyState, destroy };
}
