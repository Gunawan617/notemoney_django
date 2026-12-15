from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Category, Transaction


class TransactionApiTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username='tester',
            password='test-password',
        )
        self.category = Category.objects.create(
            name='Food',
            category_type=Category.CategoryType.EXPENSE,
        )
        self.client.force_authenticate(user=self.user)

    def test_create_transaction_uses_authenticated_user(self):
        response = self.client.post(
            '/api/transactions/',
            {
                'category': self.category.pk,
                'title': 'Lunch',
                'transaction_type': Transaction.TransactionType.EXPENSE,
                'amount': '12.50',
                'quantity': 3,
                'transaction_date': '2026-12-15',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        transaction = Transaction.objects.get()
        self.assertEqual(transaction.user, self.user)
        self.assertEqual(transaction.quantity, 3)

    def test_list_contains_only_the_authenticated_users_transactions(self):
        other_user = get_user_model().objects.create_user(
            username='another-user',
            password='test-password',
        )
        Transaction.objects.create(
            user=self.user,
            category=self.category,
            title='Mine',
            transaction_type=Transaction.TransactionType.EXPENSE,
            amount='10.00',
            transaction_date='2026-12-15',
        )
        Transaction.objects.create(
            user=other_user,
            category=self.category,
            title='Not mine',
            transaction_type=Transaction.TransactionType.EXPENSE,
            amount='20.00',
            transaction_date='2026-12-15',
        )

        response = self.client.get('/api/transactions/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['title'], 'Mine')

    def test_list_filters_transactions_by_inclusive_date_range(self):
        for title, transaction_date in [
            ('Before range', '2026-12-09'),
            ('Inside range', '2026-12-15'),
            ('After range', '2026-12-21'),
        ]:
            Transaction.objects.create(
                user=self.user,
                category=self.category,
                title=title,
                transaction_type=Transaction.TransactionType.EXPENSE,
                amount='10.00',
                transaction_date=transaction_date,
            )

        response = self.client.get(
            '/api/transactions/',
            {'date_from': '2026-12-10', 'date_to': '2026-12-20'},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual([item['title'] for item in response.data], ['Inside range'])

    def test_list_rejects_invalid_date_filter(self):
        response = self.client.get(
            '/api/transactions/',
            {'date_from': 'not-a-date'},
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('date_from', response.data)

    def test_list_rejects_end_date_before_start_date(self):
        response = self.client.get(
            '/api/transactions/',
            {'date_from': '2026-12-20', 'date_to': '2026-12-10'},
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('date_to', response.data)

    def test_categories_endpoint_returns_categories(self):
        response = self.client.get('/api/categories/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data[0]['id'], self.category.pk)
        self.assertEqual(response.data[0]['name'], self.category.name)

    def test_create_rejects_category_type_mismatch(self):
        income_category = Category.objects.create(
            name='Salary',
            category_type=Category.CategoryType.INCOME,
        )

        response = self.client.post(
            '/api/transactions/',
            {
                'category': income_category.pk,
                'title': 'Incorrect type',
                'transaction_type': Transaction.TransactionType.EXPENSE,
                'amount': '12.50',
                'transaction_date': '2026-12-15',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('transaction_type', response.data)
        self.assertEqual(Transaction.objects.count(), 0)

    def test_create_rejects_non_positive_amount(self):
        response = self.client.post(
            '/api/transactions/',
            {
                'category': self.category.pk,
                'title': 'Zero amount',
                'transaction_type': Transaction.TransactionType.EXPENSE,
                'amount': '0',
                'transaction_date': '2026-12-15',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('amount', response.data)
        self.assertEqual(Transaction.objects.count(), 0)

    def test_create_rejects_non_positive_quantity(self):
        response = self.client.post(
            '/api/transactions/',
            {
                'category': self.category.pk,
                'title': 'No items',
                'transaction_type': Transaction.TransactionType.EXPENSE,
                'amount': '12.50',
                'quantity': 0,
                'transaction_date': '2026-12-15',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('quantity', response.data)
        self.assertEqual(Transaction.objects.count(), 0)

    def test_patch_rejects_type_mismatch_with_existing_category(self):
        transaction = Transaction.objects.create(
            user=self.user,
            category=self.category,
            title='Lunch',
            transaction_type=Transaction.TransactionType.EXPENSE,
            amount='12.50',
            transaction_date='2026-12-15',
        )

        response = self.client.patch(
            f'/api/transactions/{transaction.pk}/',
            {'transaction_type': Transaction.TransactionType.INCOME},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('transaction_type', response.data)

    def test_patch_rejects_category_mismatch_with_existing_type(self):
        income_category = Category.objects.create(
            name='Salary',
            category_type=Category.CategoryType.INCOME,
        )
        transaction = Transaction.objects.create(
            user=self.user,
            category=self.category,
            title='Lunch',
            transaction_type=Transaction.TransactionType.EXPENSE,
            amount='12.50',
            transaction_date='2026-12-15',
        )

        response = self.client.patch(
            f'/api/transactions/{transaction.pk}/',
            {'category': income_category.pk},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('transaction_type', response.data)

    def test_delete_removes_the_authenticated_users_transaction(self):
        transaction = Transaction.objects.create(
            user=self.user,
            category=self.category,
            title='Delete me',
            transaction_type=Transaction.TransactionType.EXPENSE,
            amount='12.50',
            quantity=2,
            transaction_date='2026-12-15',
        )

        response = self.client.delete(
            f'/api/transactions/{transaction.pk}/',
        )

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(
            Transaction.objects.filter(pk=transaction.pk).exists()
        )
