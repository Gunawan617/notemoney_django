from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase


class RegistrationApiTests(APITestCase):
    def test_registration_creates_a_regular_user(self):
        response = self.client.post(
            '/api/accounts/register/',
            {
                'username': 'new-member',
                'email': 'new-member@example.com',
                'password': 'Secure-Password-94827',
                'password_confirm': 'Secure-Password-94827',
                'is_staff': True,
                'is_superuser': True,
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = get_user_model().objects.get(username='new-member')
        self.assertEqual(user.email, 'new-member@example.com')
        self.assertTrue(user.check_password('Secure-Password-94827'))
        self.assertFalse(user.is_staff)
        self.assertFalse(user.is_superuser)
        self.assertNotIn('password', response.data)

    def test_registration_rejects_mismatched_passwords(self):
        response = self.client.post(
            '/api/accounts/register/',
            {
                'username': 'new-member',
                'email': 'new-member@example.com',
                'password': 'Secure-Password-94827',
                'password_confirm': 'Different-Password-94827',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('password_confirm', response.data)
        self.assertFalse(
            get_user_model().objects.filter(username='new-member').exists()
        )
