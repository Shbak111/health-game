import cv2
import mediapipe as mp
import numpy as np
import pandas as pd
from PIL import Image
from exercise_keypoints import EXERCISE_KEYPOINTS
import tensorflow as tf
class PoseAnalyzer:
    def __init__(self):
        self.mp_pose = mp.solutions.pose
        gpus = tf.config.experimental.list_physical_devices('GPU')
        if gpus:
            try:
                for gpu in gpus:
                    tf.config.experimental.set_memory_growth(gpu, True)
            except RuntimeError as e:
                print(e)
                
        self.pose = self.mp_pose.Pose(
            static_image_mode=False,
            model_complexity=2,
            min_detection_confidence=0.7,
            min_tracking_confidence=0.7,
            enable_segmentation=True
        )

    def analyze_gif(self, gif_path, exercise_type):
        """GIF 파일에서 프레임별 포즈를 분석합니다."""
        gif = Image.open(gif_path)
        frames_data = []
        
        try:
            frame_count = 0
            while True:
                frame = gif.convert('RGB')
                frame_array = np.array(frame)
                
                frame_data = self.analyze_frame(frame_array, exercise_type)
                if frame_data:
                    frame_data['frame_number'] = frame_count
                    frames_data.append(frame_data)
                
                frame_count += 1
                gif.seek(frame_count)
        except EOFError:
            pass
        finally:
            gif.close()
            
        return pd.DataFrame(frames_data) if frames_data else None

    def analyze_frame(self, frame, exercise_type):
        """단일 프레임에서 포즈를 분석합니다."""
        if exercise_type not in EXERCISE_KEYPOINTS:
            raise ValueError(f"Unknown exercise type: {exercise_type}")
            
        results = self.pose.process(frame)
        if not results.pose_landmarks:
            return None
            
        return self._extract_frame_data(results.pose_landmarks, EXERCISE_KEYPOINTS[exercise_type])

    def _calculate_angle(self, p1, p2, p3):
        """세 점 사이의 각도를 계산합니다."""
        if not all([p1, p2, p3]) or any(p.visibility < 0.5 for p in [p1, p2, p3]):
            return None
            
        vector1 = np.array([p1.x - p2.x, p1.y - p2.y, p1.z - p2.z])
        vector2 = np.array([p3.x - p2.x, p3.y - p2.y, p3.z - p2.z])
        
        if np.all(np.abs(vector1) < 1e-6) or np.all(np.abs(vector2) < 1e-6):
            return None
            
        cos_angle = np.dot(vector1, vector2) / (np.linalg.norm(vector1) * np.linalg.norm(vector2))
        angle = np.degrees(np.arccos(np.clip(cos_angle, -1.0, 1.0)))
        
        return angle

    def _extract_frame_data(self, landmarks, exercise_config):
        """프레임에서 주요 키포인트와 각도 정보를 추출합니다."""
        frame_info = {}
        
        # 키포인트 추출
        for kp in exercise_config['keypoints']:
            idx = self.mp_pose.PoseLandmark[kp].value
            landmark = landmarks.landmark[idx]
            
            frame_info[f'{kp}_x'] = landmark.x
            frame_info[f'{kp}_y'] = landmark.y
            frame_info[f'{kp}_z'] = landmark.z
            frame_info[f'{kp}_visibility'] = landmark.visibility
        
        # 각도 계산
        for angle_name, points in exercise_config['angles']:
            p1_idx = self.mp_pose.PoseLandmark[points[0]].value
            p2_idx = self.mp_pose.PoseLandmark[points[1]].value
            p3_idx = self.mp_pose.PoseLandmark[points[2]].value
            
            angle = self._calculate_angle(
                landmarks.landmark[p1_idx],
                landmarks.landmark[p2_idx],
                landmarks.landmark[p3_idx]
            )
            
            if angle is not None:
                frame_info[angle_name] = angle
            
        return frame_info if len(frame_info) > 0 else None

    def close(self):
        """리소스를 정리합니다."""
        self.pose.close()