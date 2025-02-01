import './WhiteBackButton.css';
import { useNavigate } from 'react-router-dom';

const WhiteBackButton = () => {
  const navigate = useNavigate()
  return (
    <button className="white-back-button" onClick={() => navigate(-1)}>⟲</button>
  )
}

export default WhiteBackButton;