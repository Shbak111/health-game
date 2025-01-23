import yt_dlp
import cv2
import imageio
import numpy as np
import os

def download_youtube_video(youtube_url, output_path):
    """YouTube 영상을 다운로드합니다."""
    ydl_opts = {
        'format': 'best[height<=1080]',
        'outtmpl': output_path,
        'quiet': True,
        'no_warnings': True,
    }
    
    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            ydl.download([youtube_url])
    except Exception as e:
        raise Exception(f"Failed to download video: {str(e)}")

def video_to_gif(video_path, gif_path, start_time, end_time, fps=30):
    """비디오의 특정 구간을 GIF로 변환합니다."""
    if not os.path.exists(video_path):
        raise FileNotFoundError(f"Video file not found: {video_path}")
        
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise Exception("Error opening video file")
    
    # 비디오 프로퍼티 가져오기
    video_fps = int(cap.get(cv2.CAP_PROP_FPS))
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    duration = total_frames / video_fps
    
    # 시간 범위 검증
    if start_time >= duration or end_time > duration or start_time >= end_time:
        raise ValueError(f"Invalid time range. Video duration: {duration}s")
    
    # 목표 프레임 수 계산
    target_frame_count = int((end_time - start_time) * fps)
    
    # 시작/끝 프레임 계산
    start_frame = int(start_time * video_fps)
    end_frame = int(end_time * video_fps)
    
    # 균일한 간격으로 프레임 위치 생성
    frame_positions = np.linspace(start_frame, end_frame - 1, target_frame_count, dtype=int)
    
    frames = []
    target_size = (1280, 720)
    
    for target_pos in frame_positions:
        # 원하는 프레임으로 이동
        cap.set(cv2.CAP_PROP_POS_FRAMES, target_pos)
        ret, frame = cap.read()
        if not ret:
            break
        
        frame = cv2.resize(frame, target_size)
        frame_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        frames.append(frame_rgb)
    
    cap.release()
    
    if not frames:
        raise Exception("No frames were extracted from the video")
    
    try:
        imageio.mimsave(
            gif_path,
            frames,
            fps=fps,
            optimize=True,
            subrectangles=True
        )
    except Exception as e:
        raise Exception(f"Failed to save GIF: {str(e)}")
    
    # 저장된 파일 검증
    if not os.path.exists(gif_path) or os.path.getsize(gif_path) == 0:
        raise Exception("Failed to create valid GIF file")
    
    return len(frames)