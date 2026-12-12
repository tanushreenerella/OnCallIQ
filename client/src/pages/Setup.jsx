import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  members as membersApi,
  policies as policiesApi,
  rotations as rotationsApi,
  services as servicesApi,
  getErrorMessage,
} from '../api';
import Alert from '../components/Alert';
import Loading from '../components/Loading';
import PoliciesSetup from '../components/setup/PoliciesSetup';
import RotationSetup from '../components/setup/RotationSetup';
import ServicesSetup from '../components/setup/ServicesSetup';
import './Login.css';
import './Setup.css';

export default function Setup() {
  const { team } = useOutletContext();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([servicesApi.list(), membersApi.list(), rotationsApi.list(), policiesApi.list()])
      .then(([services, members, rotations, policies]) =>
        setData({ services, members, rotation: rotations[0] || null, policies })
      )
      .catch((err) => setError(getErrorMessage(err)));
  }, [team._id]);

  return (
    <div className="setup">
      <h1>Setup</h1>
      <Alert message={error} />
      {!data && !error && <Loading label="Loading setup…" />}
      {data && (
        <>
          <ServicesSetup initialServices={data.services} />
          <RotationSetup initialRotation={data.rotation} members={data.members} />
          <PoliciesSetup initialPolicies={data.policies} />
        </>
      )}
    </div>
  );
}
