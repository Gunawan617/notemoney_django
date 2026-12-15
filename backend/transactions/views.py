from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Category, Transaction
from .serializers import (
    CategorySerializer,
    TransactionDateFilterSerializer,
    TransactionSerializer,
)


class CategoryListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        categories = Category.objects.all()
        serializer = CategorySerializer(categories, many=True)
        return Response(serializer.data)


class TransactionListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        filter_serializer = TransactionDateFilterSerializer(
            data=request.query_params,
        )
        filter_serializer.is_valid(raise_exception=True)

        transactions = Transaction.objects.filter(user=request.user)
        date_from = filter_serializer.validated_data.get('date_from')
        date_to = filter_serializer.validated_data.get('date_to')

        if date_from:
            transactions = transactions.filter(
                transaction_date__gte=date_from,
            )
        if date_to:
            transactions = transactions.filter(
                transaction_date__lte=date_to,
            )

        serializer = TransactionSerializer(transactions, many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = TransactionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        transaction = serializer.save(user=request.user)
        return Response(
            TransactionSerializer(transaction).data,
            status=status.HTTP_201_CREATED,
        )


class TransactionDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get_object(self, request, pk):
        return get_object_or_404(Transaction, pk=pk, user=request.user)

    def get(self, request, pk):
        transaction = self.get_object(request, pk)
        serializer = TransactionSerializer(transaction)
        return Response(serializer.data)

    def put(self, request, pk):
        transaction = self.get_object(request, pk)
        serializer = TransactionSerializer(transaction, data=request.data)
        serializer.is_valid(raise_exception=True)
        transaction = serializer.save()
        return Response(TransactionSerializer(transaction).data)

    def patch(self, request, pk):
        transaction = self.get_object(request, pk)
        serializer = TransactionSerializer(
            transaction,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        transaction = serializer.save()
        return Response(TransactionSerializer(transaction).data)

    def delete(self, request, pk):
        transaction = self.get_object(request, pk)
        transaction.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
