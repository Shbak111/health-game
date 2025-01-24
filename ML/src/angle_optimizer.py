from sklearn.preprocessing import StandardScaler
import tensorflow as tf
from tensorflow.keras.models import Sequential, save_model, load_model
from tensorflow.keras.layers import LSTM, Dense
from tensorflow.keras.layers import Dropout
from tensorflow.keras.optimizers import Adam
import numpy as np
import pandas as pd
import json
import os
from exercise_keypoints import EXERCISE_KEYPOINTS

class AngleOptimizer:
   def __init__(self, exercise_type):
    self.exercise_type = exercise_type
    self.models = {}
    self.scalers = {}
    self.optimal_angles = {}
    self.sequence_length = 20

   def _prepare_sequences(self, X_data, y_data=None):
        if y_data is not None:
            X, y = [], []
            for i in range(len(X_data) - self.sequence_length):
                X.append(X_data[i:i + self.sequence_length])
                y.append(y_data[i + self.sequence_length])
            return np.array(X), np.array(y)
        else:
            X = []
            for i in range(len(X_data) - self.sequence_length + 1):
                X.append(X_data[i:i + self.sequence_length])
            return np.array(X)

   def fit(self, frame_data):
        if frame_data.empty:
            raise ValueError("No frame data provided")
            
        keypoint_columns = [col for col in frame_data.columns 
                        if any(kp in col for kp in EXERCISE_KEYPOINTS[self.exercise_type]['keypoints'])]
        angle_columns = [angle[0] for angle in EXERCISE_KEYPOINTS[self.exercise_type]['angles']]
        
        for target_angle in angle_columns:
            valid_data = frame_data.dropna(subset=[target_angle] + keypoint_columns)
            if len(valid_data) < self.sequence_length + 10:
                continue

            X = valid_data[keypoint_columns].values
            y = valid_data[target_angle].values
            
            scaler = StandardScaler()
            X_scaled = scaler.fit_transform(X)
            
            X_seq, y_seq = self._prepare_sequences(X_scaled, y)
            
            model = Sequential([
                LSTM(128, return_sequences=True, input_shape=(self.sequence_length, len(keypoint_columns))),
                BatchNormalization(),
                LSTM(64, return_sequences=True),
                BatchNormalization(), 
                LSTM(32),
                Dense(32, activation='relu'),
                Dense(len(angle_columns))  # 모든 각도를 한번에 예측
            ])

            model.compile(
                optimizer=Adam(learning_rate=0.001),
                loss='mse',
                metrics=['accuracy']
            )
            model.fit(X_seq, y_seq, epochs=100, batch_size=32, validation_split=0.2, verbose=0)
            
            self.models[target_angle] = model
            self.scalers[target_angle] = scaler
            
            train_predictions = model.predict(X_seq)
            self._calculate_optimal_angles(train_predictions, target_angle)

   def _calculate_optimal_angles(self, predictions, target_angle):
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

   @tf.function(reduce_retracing = True)
   def predict(self, frame_data):
       if not self.models:
           raise ValueError("Models not trained yet")
           
       results = {}
       for angle_name, model in self.models.items():
           keypoint_columns = [col for col in frame_data.columns 
                             if any(kp in col for kp in EXERCISE_KEYPOINTS[self.exercise_type]['keypoints'])]
           
           X = frame_data[keypoint_columns]
           X_scaled = self.scalers[angle_name].transform(X)
           
           if len(X_scaled) >= self.sequence_length:
               X_seq = np.array([X_scaled[-self.sequence_length:]])
               pred = float(model.predict(X_seq)[0])
               
               optimal = self.optimal_angles[angle_name]
               deviation = abs(pred - optimal['mean']) / optimal['std']
               
               results[angle_name] = {
                   'predicted': pred,
                   'optimal_mean': optimal['mean'],
                   'deviation_score': float(deviation),
                   'is_outlier': bool(deviation > 2.0)
               }
       
       return results

   def get_optimal_angles(self):
       return self.optimal_angles

def save_optimal_angles(optimal_angles, output_path):
    try:
        directory = os.path.dirname(output_path)
        if not os.path.exists(directory):
            os.makedirs(directory)
            
        with open(output_path, 'w') as f:
            json.dump(optimal_angles, f, indent=4)
            f.flush()
            os.fsync(f.fileno())
            
        return os.path.exists(output_path)
    except Exception as e:
        print(f"Error saving angles: {str(e)}")
        return False

def load_optimal_angles(input_path):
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