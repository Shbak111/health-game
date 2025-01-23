from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
import numpy as np
import pandas as pd
import json
from exercise_keypoints import EXERCISE_KEYPOINTS

class AngleOptimizer:
    def __init__(self, exercise_type):
        self.exercise_type = exercise_type
        self.models = {}
        self.scalers = {}
        self.optimal_angles = {}

    def train(self, frame_data):
        """프레임 데이터를 사용하여 각도별 모델을 학습시킵니다."""
        if frame_data.empty:
            raise ValueError("No frame data provided")
            
        # 학습에 사용할 키포인트 컬럼 선택
        keypoint_columns = [
            col for col in frame_data.columns 
            if any(kp in col for kp in EXERCISE_KEYPOINTS[self.exercise_type]['keypoints'])
        ]
        
        # 각도 컬럼
        angle_columns = [angle[0] for angle in EXERCISE_KEYPOINTS[self.exercise_type]['angles']]
        
        # 각 각도별로 모델 학습
        for target_angle in angle_columns:
            # 결측치가 있는 행 제거
            valid_data = frame_data.dropna(subset=[target_angle] + keypoint_columns)
            
            if len(valid_data) < 10:  # 최소 데이터 수 확인
                continue
                
            X = valid_data[keypoint_columns]
            y = valid_data[target_angle]
            
            # 데이터 분할
            X_train, X_test, y_train, y_test = train_test_split(
                X, y, test_size=0.2, random_state=42
            )
            
            # 스케일링
            scaler = StandardScaler()
            X_train_scaled = scaler.fit_transform(X_train)
            X_test_scaled = scaler.transform(X_test)
            
            # 모델 학습
            rf_model = RandomForestRegressor(
                n_estimators=100,
                max_depth=None,
                min_samples_split=5,
                random_state=42
            )
            rf_model.fit(X_train_scaled, y_train)
            
            # 모델과 스케일러 저장
            self.models[target_angle] = rf_model
            self.scalers[target_angle] = scaler
            
            # 최적 각도 계산 (이상치 제외)
            predictions = rf_model.predict(X_test_scaled)
            q1, q3 = np.percentile(predictions, [25, 75])
            iqr = q3 - q1
            valid_preds = predictions[
                (predictions >= q1 - 1.5 * iqr) & 
                (predictions <= q3 + 1.5 * iqr)
            ]
            
            self.optimal_angles[target_angle] = {
                'mean': float(np.mean(valid_preds)),
                'std': float(np.std(valid_preds)),
                'min': float(np.min(valid_preds)),
                'max': float(np.max(valid_preds))
            }

    def get_optimal_angles(self):
        """학습된 최적 각도를 반환합니다."""
        return self.optimal_angles

    def predict(self, frame_data):
        """새로운 프레임 데이터에 대해 각도를 예측하고 평가합니다."""
        if not self.models:
            raise ValueError("Models not trained yet")
            
        results = {}
        
        for angle_name, model in self.models.items():
            keypoint_columns = [
                col for col in frame_data.columns 
                if any(kp in col for kp in EXERCISE_KEYPOINTS[self.exercise_type]['keypoints'])
            ]
            
            X = frame_data[keypoint_columns]
            X_scaled = self.scalers[angle_name].transform(X)
            
            predictions = model.predict(X_scaled)
            optimal = self.optimal_angles[angle_name]
            
            for i, pred in enumerate(predictions):
                deviation = abs(pred - optimal['mean']) / optimal['std']
                
                results[f"{angle_name}_frame_{i}"] = {
                    'predicted': float(pred),
                    'optimal_mean': optimal['mean'],
                    'deviation_score': float(deviation),
                    'is_outlier': bool(deviation > 2.0)  # 2 표준편차 이상 차이나면 이상치
                }
        
        return results

def save_optimal_angles(optimal_angles, output_path):
    """최적 각도를 JSON 파일로 저장합니다."""
    with open(output_path, 'w') as f:
        json.dump(optimal_angles, f, indent=4)

def load_optimal_angles(input_path):
    """저장된 최적 각도를 불러옵니다."""
    with open(input_path, 'r') as f:
        return json.load(f)

def generate_angle_reference():
    """각 운동별 올바른 자세에서의 각도 범위를 정의합니다."""
    angle_references = {
        'BURPEE': {
            'hip_angle': {
                'min': 85,
                'max': 170,
                'weight': 1.0,
                'description': '엉덩이 각도'
            },
            'knee_angle': {
                'min': 80,
                'max': 175,
                'weight': 1.0,
                'description': '무릎 각도'
            },
            'elbow_angle': {
                'min': 85,
                'max': 175,
                'weight': 0.8,
                'description': '팔꿈치 각도'
            }
        },
        'JUMP_SQUAT': {
            'hip_angle': {
                'min': 85,
                'max': 170,
                'weight': 1.0,
                'description': '엉덩이 각도'
            },
            'knee_angle': {
                'min': 80,
                'max': 175,
                'weight': 1.0,
                'description': '무릎 각도'
            },
            'ankle_angle': {
                'min': 70,
                'max': 100,
                'weight': 0.8,
                'description': '발목 각도'
            }
        },
        'JUMPING_JACK': {
            'shoulder_angle': {
                'min': 30,
                'max': 180,
                'weight': 1.0,
                'description': '어깨 벌리기 각도'
            },
            'hip_spread': {
                'min': 30,
                'max': 90,
                'weight': 0.9,
                'description': '다리 벌리기 각도'
            },
            'knee_angle': {
                'min': 150,
                'max': 180,
                'weight': 0.8,
                'description': '무릎 각도'
            }
        },
        'PUSH_UP': {
            'elbow_angle': {
                'min': 85,
                'max': 175,
                'weight': 1.0,
                'description': '팔꿈치 굽힘 각도'
            },
            'body_line': {
                'min': 170,
                'max': 180,
                'weight': 0.9,
                'description': '전신 일자 유지'
            },
            'shoulder_alignment': {
                'min': 80,
                'max': 100,
                'weight': 0.8,
                'description': '어깨 정렬'
            }
        },
        'DEADLIFT': {
            'hip_angle': {
                'min': 85,
                'max': 170,
                'weight': 1.0,
                'description': '엉덩이 각도'
            },
            'knee_angle': {
                'min': 140,
                'max': 175,
                'weight': 0.9,
                'description': '무릎 각도'
            },
            'back_angle': {
                'min': 85,
                'max': 100,
                'weight': 1.0,
                'description': '등 각도'
            }
        },
        'KNEE_UP': {
            'hip_knee_angle': {
                'min': 45,
                'max': 120,
                'weight': 1.0,
                'description': '무릎 들기 각도'
            },
            'knee_height': {
                'min': 85,
                'max': 120,
                'weight': 0.9,
                'description': '무릎 높이'
            },
            'standing_leg_angle': {
                'min': 170,
                'max': 180,
                'weight': 0.8,
                'description': '지지 다리 각도'
            }
        },
        'PLANK': {
            'elbow_angle': {
                'min': 85,
                'max': 95,
                'weight': 0.9,
                'description': '팔꿈치 지지 각도'
            },
            'body_line': {
                'min': 170,
                'max': 180,
                'weight': 1.0,
                'description': '전신 일자 유지'
            },
            'hip_alignment': {
                'min': 170,
                'max': 180,
                'weight': 1.0,
                'description': '엉덩이 정렬'
            }
        },
        'SQUAT': {
            'hip_angle': {
                'min': 85,
                'max': 170,
                'weight': 1.0,
                'description': '엉덩이 각도'
            },
            'knee_angle': {
                'min': 80,
                'max': 175,
                'weight': 1.0,
                'description': '무릎 각도'
            },
            'ankle_angle': {
                'min': 70,
                'max': 100,
                'weight': 0.8,
                'description': '발목 각도'
            }
        },
        'LUNGE': {
            'front_knee_angle': {
                'min': 85,
                'max': 95,
                'weight': 1.0,
                'description': '앞다리 무릎 각도'
            },
            'back_knee_angle': {
                'min': 85,
                'max': 95,
                'weight': 1.0,
                'description': '뒷다리 무릎 각도'
            },
            'hip_angle': {
                'min': 150,
                'max': 180,
                'weight': 0.8,
                'description': '엉덩이 각도'
            }
        },
        'MOUNTAIN_CLIMBER': {
            'plank_line': {
                'min': 170,
                'max': 180,
                'weight': 1.0,
                'description': '플랭크 자세 유지'
            },
            'knee_drive': {
                'min': 45,
                'max': 120,
                'weight': 0.9,
                'description': '무릎 끌어올리기'
            },
            'arm_angle': {
                'min': 85,
                'max': 95,
                'weight': 0.8,
                'description': '팔꿈치 지지 각도'
            }
        }
    }
    
    return angle_references