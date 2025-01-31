import asyncio
import os
import base64
from aiohttp import web
import socketio
import cv2
import mediapipe as mp
import numpy as np
import json
from datetime import datetime

# Socket.IO 서버 생성
sio = socketio.AsyncServer(cors_allowed_origins='*', async_mode='aiohttp')
app = web.Application()
sio.attach(app)

# 키포인트 정의
KEYPOINT_DICT = {
   'NOSE': 0,
   'LEFT_SHOULDER': 11, 'RIGHT_SHOULDER': 12,
   'LEFT_ELBOW': 13, 'RIGHT_ELBOW': 14,
   'LEFT_WRIST': 15, 'RIGHT_WRIST': 16,
   'LEFT_HIP': 23, 'RIGHT_HIP': 24,
   'LEFT_KNEE': 25, 'RIGHT_KNEE': 26,
   'LEFT_ANKLE': 27, 'RIGHT_ANKLE': 28,
   'LEFT_FOOT_INDEX': 31, 'RIGHT_FOOT_INDEX': 32
}

# 운동별 키포인트 및 각도 정의
EXERCISE_KEYPOINTS = {
   'BURPEE': {
       'keypoints': [
           'NOSE',                          # 0
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
           'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',       # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('hip_angle', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')),
           ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('elbow_angle', ('LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST')),
           ('jump_height', ('NOSE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX'))
       ]
   },
   'JUMP_SQUAT': {
       'keypoints': [
           'NOSE',                          # 0
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_HIP', 'RIGHT_HIP',          # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',        # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',      # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('hip_angle', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')),
           ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('ankle_angle', ('LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX')),
           ('jump_height', ('NOSE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX'))
       ]
   },
   'JUMPING_JACK': {
       'keypoints': [
           'NOSE',                          # 0
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
           'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',       # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('shoulder_angle', ('LEFT_ELBOW', 'LEFT_SHOULDER', 'RIGHT_SHOULDER')),
           ('hip_spread', ('LEFT_KNEE', 'LEFT_HIP', 'RIGHT_HIP')),
           ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('jump_height', ('NOSE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX'))
       ]
   },
   'PUSH_UP': {
       'keypoints': [
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
           'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_ANKLE', 'RIGHT_ANKLE'        # 27, 28
       ],
       'angles': [
           ('elbow_angle', ('LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST')),
           ('body_line', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE')),
           ('shoulder_alignment', ('LEFT_SHOULDER', 'RIGHT_SHOULDER', 'LEFT_HIP'))
       ]
   },
   'DEADLIFT': {
       'keypoints': [
           'NOSE',                          # 0
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',       # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('hip_angle', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')),
           ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('back_angle', ('NOSE', 'LEFT_SHOULDER', 'LEFT_HIP'))
       ]
   },
   'KNEE_UP': {
       'keypoints': [
           'NOSE',                          # 0
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',       # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('hip_knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('knee_height', ('NOSE', 'LEFT_HIP', 'LEFT_KNEE')),
           ('standing_leg_angle', ('RIGHT_HIP', 'RIGHT_KNEE', 'RIGHT_ANKLE'))
       ]
   },
   'PLANK': {
       'keypoints': [
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
           'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_ANKLE', 'RIGHT_ANKLE'        # 27, 28
       ],
       'angles': [
           ('elbow_angle', ('LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST')),
           ('body_line', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE')),
           ('hip_alignment', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE'))
       ]
   },
   'SQUAT': {
       'keypoints': [
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_HIP', 'RIGHT_HIP',          # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',        # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',      # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('hip_angle', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')),
           ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('ankle_angle', ('LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX'))
       ]
   },
   'LUNGE': {
       'keypoints': [
           'LEFT_HIP', 'RIGHT_HIP',          # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',        # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',      # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX',  # 31, 32
           'LEFT_SHOULDER', 'RIGHT_SHOULDER' # 11, 12
       ],
       'angles': [
           ('front_knee_angle', ('RIGHT_HIP', 'RIGHT_KNEE', 'RIGHT_ANKLE')),
           ('back_knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('hip_angle', ('RIGHT_SHOULDER', 'RIGHT_HIP', 'RIGHT_KNEE')), 
           ('stance_width', ('LEFT_ANKLE', 'RIGHT_HIP', 'RIGHT_ANKLE')),
           ('torso_angle', ('LEFT_SHOULDER', 'RIGHT_SHOULDER', 'RIGHT_HIP'))
       ]
   },
   'MOUNTAIN_CLIMBER': {
       'keypoints': [
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
           'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE'        # 27, 28
       ],
       'angles': [
           ('plank_line', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE')),
           ('knee_drive', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('arm_angle', ('LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST'))
       ]
   }
}

class ExerciseAnalyzer:
   def __init__(self):
       # Mediapipe 설정
       self.mp_pose = mp.solutions.pose
       self.pose = self.mp_pose.Pose(
           static_image_mode=False,
           model_complexity=2,
           smooth_landmarks=True,
           min_detection_confidence=0.5,
           min_tracking_confidence=0.5
       )
       
       # 템플릿 파일 로드
       current_dir = os.path.dirname(os.path.abspath(__file__))
       template_path = os.path.join(current_dir, '..', 'data', 'truth_values', 'exercise_templates.json')
       
       with open(template_path, 'r') as f:
           self.templates = json.load(f)

   def calculate_angle(self, landmarks, p1_name, p2_name, p3_name):
       """세 점 사이의 각도 계산"""
       p1_idx = KEYPOINT_DICT[p1_name]
       p2_idx = KEYPOINT_DICT[p2_name]
       p3_idx = KEYPOINT_DICT[p3_name]
       
       p1 = np.array([landmarks[p1_idx].x, landmarks[p1_idx].y])
       p2 = np.array([landmarks[p2_idx].x, landmarks[p2_idx].y])
       p3 = np.array([landmarks[p3_idx].x, landmarks[p3_idx].y])
       
       radians = np.arctan2(p3[1]-p2[1], p3[0]-p2[0]) - np.arctan2(p1[1]-p2[1], p1[0]-p2[0])
       angle = np.abs(radians*180.0/np.pi)
       
       if angle > 180.0:
           angle = 360-angle
           
       return angle

   def analyze_frame(self, frame, exercise_type):
       """프레임 분석 및 정확도 계산"""
       rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
       results = self.pose.process(rgb_frame)
       
       if not results.pose_landmarks:
           return None

       current_angles = {}
       for angle_name, points in EXERCISE_KEYPOINTS[exercise_type]['angles']:
           angle = self.calculate_angle(
               results.pose_landmarks.landmark,
               *points
           )
           current_angles[angle_name] = angle

       best_phase = None
       best_accuracy = 0
       phase_accuracies = {}

       for phase, phase_data in self.templates["exercises"][exercise_type]["phases"].items():
           reference_angles = phase_data["reference_angles"]
           tolerances = phase_data["tolerance"]
           
           accuracies = []
           for angle_name, target in reference_angles.items():
               if angle_name in current_angles:
                   diff = abs(current_angles[angle_name] - target)
                   tolerance = tolerances[angle_name]
                   accuracy = max(0, 100 - (diff / tolerance * 100))
                   accuracies.append(accuracy)
           
           phase_accuracy = np.mean(accuracies) if accuracies else 0
           phase_accuracies[phase] = phase_accuracy
           
           if phase_accuracy > best_accuracy:
               best_accuracy = phase_accuracy
               best_phase = phase

       mp_drawing = mp.solutions.drawing_utils
       annotated_frame = frame.copy()
       mp_drawing.draw_landmarks(
           annotated_frame,
           results.pose_landmarks,
           self.mp_pose.POSE_CONNECTIONS
       )

       return {
           "timestamp": datetime.now().isoformat(),
           "exercise_type": exercise_type,
           "current_phase": best_phase,
           "phase_progress": self.templates["exercises"][exercise_type]["phases"][best_phase]["progress"],
           "overall_accuracy": best_accuracy,
           "phase_accuracies": phase_accuracies,
           "current_angles": current_angles,
           "annotated_frame": base64.b64encode(cv2.imencode('.jpg', annotated_frame)[1]).decode()
       }

current_exercise_type = "SQUAT"

@sio.event
async def connect(sid, environ):
   print(f'Client connected: {sid}')
   global is_connected
   is_connected = True

@sio.event
async def disconnect(sid):
   print(f'Client disconnected: {sid}')
   global is_connected
   is_connected = False

@sio.event
async def exercise_change(sid, data):
   global current_exercise_type
   current_exercise_type = data["exerciseType"]
   print(f'Exercise changed to: {current_exercise_type}')

async def analyze_and_emit():
    analyzer = ExerciseAnalyzer()
    cap = cv2.VideoCapture(0)
    frame_count = 0
    
    # 카메라 설정
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
    cap.set(cv2.CAP_PROP_FPS, 30)
    
    if not cap.isOpened():
        print("Error: Could not open camera")
        return

    print("\nStarting exercise analysis... Press 'q' to quit")
    
    try:
        while True:
            frame_count += 1
            ret, frame = cap.read()
            if not ret:
                print("Error: Could not read frame")
                await asyncio.sleep(0.1)
                continue

            try:
                # 프레임 표시
                cv2.imshow('Exercise Analysis', frame)
                if cv2.waitKey(1) & 0xFF == ord('q'):
                    print("\nStopping analysis...")
                    break

                # 매 100프레임마다 상태 출력
                if frame_count % 100 == 0:
                    print(f"\nProcessed {frame_count} frames")

                result = analyzer.analyze_frame(frame, current_exercise_type)
                if result is not None:
                    print("\n" + "="*50)
                    print(f"Frame: {frame_count}")
                    print(f"Exercise Type: {result['exercise_type']}")
                    print(f"Current Phase: {result['current_phase']}")
                    print(f"Overall Accuracy: {result['overall_accuracy']:.2f}%")
                    print("\nAngles:")
                    for angle_name, angle_value in result['current_angles'].items():
                        print(f"  {angle_name}: {angle_value:.2f}°")
                    print("="*50)
                else:
                    print("\rWaiting for pose detection...", end="", flush=True)
                
            except Exception as inner_e:
                print(f"\rFrame {frame_count} processing error: {str(inner_e)}", end="", flush=True)
                continue
            
            await asyncio.sleep(0.03)

    except Exception as e:
        print(f"\nOuter error in analyze_and_emit: {str(e)}")
        print(f"Error occurred at frame {frame_count}")
    finally:
        cap.release()
        cv2.destroyAllWindows()
        print("\nAnalysis stopped.")

async def cleanup(app):
   print("Cleaning up resources...")
   if hasattr(app, 'analyzer'):
       app.analyzer.pose.close()
   cv2.destroyAllWindows()

async def start_server():
   app.on_cleanup.append(cleanup)
   
   runner = web.AppRunner(app)
   await runner.setup()
   site = web.TCPSite(runner, 'localhost', 8000)
   await site.start()
   
   print("Server started at http://localhost:8000")
   
   try:
       analyze_task = asyncio.create_task(analyze_and_emit())
       await asyncio.gather(
           analyze_task,
           asyncio.Future()  # 서버를 계속 실행 상태로 유지
       )
   except asyncio.CancelledError:
       print("Server shutting down...")
   finally:
       await runner.cleanup()

if __name__ == '__main__':
   try:
       asyncio.run(start_server())
   except KeyboardInterrupt:
       print("\nServer stopped by user")