import './BackButton.css';
import { useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';

const BackButton = ({ locate }) => {
  const navigate = useNavigate()
  return (
    <button className="back-button" onClick={() => navigate(`/${locate}`)}>⟲</button>
  )
}

BackButton.propTypes = {
  locate: PropTypes.string
};

BackButton.defaultProps = {
  locate: ""
};

export default BackButton;
