import { Redirect } from 'expo-router';

// Without this file Expo Router defaults to the first alphabetical route (debug).
// This index redirects to sign-in so the auth flow is always the landing page.
export default function Index() {
  return <Redirect href="/sign-in" />;
}
