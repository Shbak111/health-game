import os
from video_processor import download_youtube_video, video_to_gif
from pose_analyzer import PoseAnalyzer
from angle_optimizer import AngleOptimizer, save_optimal_angles
from exercise_keypoints import EXERCISE_KEYPOINTS

def process_exercise_video(youtube_url, exercise_type, start_time, end_time,video_index):
   """운동 영상을 처리하고 최적 각도를 학습합니다."""
   
   # 디렉토리 생성
   os.makedirs('data/videos', exist_ok=True)
   os.makedirs('data/gifs', exist_ok=True)
   os.makedirs('data/truth_values', exist_ok=True)
   
   # 파일 경로 설정
   video_path = f'data/videos/{exercise_type.lower()}_{video_index}.mp4'
   gif_path = f'data/gifs/{exercise_type.lower()}_{video_index}.gif'
   angles_path = f'data/truth_values/{exercise_type.lower()}_angles.json'
   
   try:
       # 유튜브 영상 다운로드
       print(f"Downloading video for {exercise_type}...")
       download_youtube_video(youtube_url, video_path)
       
       # GIF 생성
       print("Converting video to GIF...")
       frames_count = video_to_gif(video_path, gif_path, start_time, end_time, fps=30)
       print(f"Created GIF with {frames_count} frames")
       
       # 포즈 분석
       print("Analyzing pose...")
       pose_analyzer = PoseAnalyzer()
       frame_data = pose_analyzer.analyze_gif(gif_path, exercise_type)
       pose_analyzer.close()
       
       if frame_data is None or frame_data.empty:
           raise ValueError(f"No pose data could be extracted from {exercise_type}")
           
       # 각도 최적화
       print("Training angle optimizer...")
       optimizer = AngleOptimizer(exercise_type)
       optimizer.train(frame_data)
       
       # 최적 각도 저장
       optimal_angles = optimizer.get_optimal_angles()
       save_optimal_angles(optimal_angles, angles_path)
       
       print(f"Successfully processed {exercise_type}")
       print(f"Optimal angles saved to {angles_path}")
       return True
       
   except Exception as e:
       print(f"Error processing {exercise_type}: {str(e)}")
       return False

def process_existing_gifs(exercise_type):
   """Process existing GIF files for an exercise type and generate angles JSON."""
   import glob
   import os
   from pose_analyzer import PoseAnalyzer
   from angle_optimizer import AngleOptimizer, save_optimal_angles
   
   gifs_path = f'data/gifs/{exercise_type.lower()}_*.gif'
   angles_path = f'data/truth_values/{exercise_type.lower()}_angles.json'
   
   try:
       # Get all matching GIF files
       gif_files = glob.glob(gifs_path)
       if not gif_files:
           print(f"No GIF files found for {exercise_type}")
           return False
           
       print(f"Processing {len(gif_files)} GIF files for {exercise_type}")
       
       # Initialize analyzers
       pose_analyzer = PoseAnalyzer()
       optimizer = AngleOptimizer(exercise_type)
       
       # Process each GIF
       all_frame_data = []
       for gif_path in gif_files:
           frame_data = pose_analyzer.analyze_gif(gif_path, exercise_type)
           if frame_data is not None and not frame_data.empty:
               all_frame_data.append(frame_data)
       
       if not all_frame_data:
           raise ValueError(f"No valid pose data extracted from {exercise_type} GIFs")
           
       # Combine all frame data
       import pandas as pd
       combined_data = pd.concat(all_frame_data, ignore_index=True)
       
       # Train optimizer and save angles
       optimizer.train(combined_data)
       optimal_angles = optimizer.get_optimal_angles()
       save_optimal_angles(optimal_angles, angles_path)
       
       pose_analyzer.close()
       print(f"Successfully processed {exercise_type}")
       return True
       
   except Exception as e:
       print(f"Error processing {exercise_type}: {str(e)}")
       return False

def main():
   # 운동 영상 목록
   exercise_videos = [
   # Squat
   {
       'url': 'https://www.youtube.com/watch?v=MWjKQGoNW0U',
       'exercise_type': 'SQUAT',
       'start_time': 626,
       'end_time': 631
   },
   {
       'url': 'https://www.youtube.com/watch?v=jDQ_42bNT-Q',
       'exercise_type': 'SQUAT',
       'start_time': 168,
       'end_time': 171
   },
   {
       'url': 'https://www.youtube.com/watch?v=fy9URmTqNio',
       'exercise_type': 'SQUAT',
       'start_time': 458,
       'end_time': 462
   },
   
   # Jump Squat
   {
       'url': 'https://www.youtube.com/watch?v=BRfxI2Es2lE',
       'exercise_type': 'JUMP_SQUAT',
       'start_time': 0,
       'end_time':4
   },
   {
       'url': 'https://www.youtube.com/watch?v=-agAS2VbzMM',
       'exercise_type': 'JUMP_SQUAT',
       'start_time': 2,
       'end_time': 5
   },
   {
       'url': 'https://www.youtube.com/watch?v=YGGq0AE5Uyc',
       'exercise_type': 'JUMP_SQUAT',
       'start_time': 0,
       'end_time': 3
   },
   
   # Jumping Jack
   {
       'url': 'https://www.youtube.com/watch?v=uLVt6u15L98',
       'exercise_type': 'JUMPING_JACK',
       'start_time': 0,
       'end_time': 2
   },
   {
       'url': 'https://www.youtube.com/watch?v=c4DAnQ6DtF8',
       'exercise_type': 'JUMPING_JACK',
       'start_time': 2,
       'end_time': 4
   },
   {
       'url': 'https://www.youtube.com/watch?v=iSSAk4XCsRA',
       'exercise_type': 'JUMPING_JACK',
       'start_time': 22,
       'end_time': 25
   },
   
   # Burpee
   {
       'url': 'https://www.youtube.com/watch?v=qLBImHhCXSw',
       'exercise_type': 'BURPEE',
       'start_time': 110,
       'end_time': 118
   },
   {
       'url': 'https://www.youtube.com/watch?v=X34SBfiT7xo',
       'exercise_type': 'BURPEE',
       'start_time': 238,
       'end_time': 245
   },
   {
       'url': 'https://www.youtube.com/watch?v=auBLPXO8Fww',
       'exercise_type': 'BURPEE',
       'start_time': 0,
       'end_time': 8
   },
   
   # PUSH_UP
   {
       'url': 'https://www.youtube.com/watch?v=yQEx9OC2C3E',
       'exercise_type': 'PUSH_UP',
       'start_time': 6,
       'end_time': 7
   },
   {
       'url': 'https://www.youtube.com/watch?v=WDIpL0pjun0',
       'exercise_type': 'PUSH_UP',
       'start_time': 0,
       'end_time': 4
   },
   {
       'url': 'https://www.youtube.com/watch?v=aoH7qNedO8k',
       'exercise_type': 'PUSH_UP',
       'start_time': 510,
       'end_time': 513
   },
   
   # DeadLift
   {
       'url': 'https://www.youtube.com/watch?v=VL5Ab0T07e4',
       'exercise_type': 'DEADLIFT',
       'start_time': 171,
       'end_time': 175
   },
   {
       'url': 'https://www.youtube.com/watch?v=xAL7lHwj30E',
       'exercise_type': 'DEADLIFT',
       'start_time': 1,
       'end_time': 5
   },
   {
       'url': 'https://www.youtube.com/watch?v=plb5jEO4Unw',
       'exercise_type': 'DEADLIFT',
       'start_time': 0,
       'end_time': 4
   },
   
   # Knee up
   {
       'url': 'https://www.youtube.com/watch?v=oxYcegEmhjg',
       'exercise_type': 'KNEE_UP',
       'start_time': 6,
       'end_time': 10
   },
   {
       'url': 'https://www.youtube.com/watch?v=8SqmV16HEpI',
       'exercise_type': 'KNEE_UP',
       'start_time': 12,
       'end_time': 14
   },
   {
       'url': 'https://www.youtube.com/watch?v=5E8NThPrmc8',
       'exercise_type': 'KNEE_UP',
       'start_time': 1,
       'end_time': 3
   },
   
   # Plank
   {
       'url': 'https://www.youtube.com/watch?v=v54Jtmi2BwU',
       'exercise_type': 'PLANK',
       'start_time': 22,
       'end_time': 26
   },
   {
       'url': 'https://www.youtube.com/watch?v=pvIjsG5Svck',
       'exercise_type': 'PLANK',
       'start_time': 32,
       'end_time': 37
   },
   {
       'url': 'https://www.youtube.com/watch?v=Zq8nRY9P_cM',
       'exercise_type': 'PLANK',
       'start_time': 22,
       'end_time': 27
   },
   
   # Mountain Climber
   {
       'url': 'https://www.youtube.com/watch?v=ruQ4ZwncXBg',
       'exercise_type': 'MOUNTAIN_CLIMBER',
       'start_time': 17,
       'end_time': 19
   },
   {
       'url': 'https://www.youtube.com/watch?v=kLh-uczlPLg',
       'exercise_type': 'MOUNTAIN_CLIMBER',
       'start_time': 0,
       'end_time': 2
   },
   {
       'url': 'https://www.youtube.com/watch?v=cnyTQDSE884',
       'exercise_type': 'MOUNTAIN_CLIMBER',
       'start_time': 59,
       'end_time': 61
   },
   
   # Lunge
   {
       'url': 'https://www.youtube.com/watch?v=wrwwXE_x-pQ',
       'exercise_type': 'LUNGE',
       'start_time': 92,
       'end_time': 96
   },
   {
       'url': 'https://www.youtube.com/watch?v=tTej-ax9XiA',
       'exercise_type': 'LUNGE',
       'start_time': 11,
       'end_time': 15
   },
   {
       'url': 'https://www.youtube.com/watch?v=9gglI77Kzq8',
       'exercise_type': 'LUNGE',
       'start_time': 0,
       'end_time': 3
   }
   ]
   
   # 1. 유튜브에서 새 영상 다운로드 및 처리
   
   exercise_counts = {}
   for video in exercise_videos:
       exercise_type = video['exercise_type']
       current_index = exercise_counts.get(exercise_type, 1)
       exercise_counts[exercise_type] = current_index + 1
       
       success = process_exercise_video(
           video['url'],
           exercise_type,
           video['start_time'],
           video['end_time'],
           current_index
       )
       
       if not success:
           print(f"Failed to process {video['exercise_type']}")
       else:
           print(f"Successfully processed {video['exercise_type']}")
 
   # 2. 모든 운동 타입에 대해 기존 GIF 처리
   for exercise_type in EXERCISE_KEYPOINTS.keys():
       process_existing_gifs(exercise_type)

if __name__ == "__main__":
   main()