from rest_framework import serializers

from .models import Category, Transaction


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'category_type', 'created_at']
        read_only_fields = ['id', 'created_at']


class TransactionDateFilterSerializer(serializers.Serializer):
    date_from = serializers.DateField(required=False)
    date_to = serializers.DateField(required=False)

    def validate(self, attrs):
        date_from = attrs.get('date_from')
        date_to = attrs.get('date_to')

        if date_from and date_to and date_from > date_to:
            raise serializers.ValidationError({
                'date_to': 'Tanggal akhir tidak boleh sebelum tanggal awal.'
            })

        return attrs


class TransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Transaction
        fields = [
            'id',
            'user',
            'category',
            'title',
            'transaction_type',
            'amount',
            'quantity',
            'description',
            'transaction_date',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'user', 'created_at', 'updated_at']

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                'Jumlah transaksi harus lebih dari 0'
            )
        return value

    def validate(self, attrs):
        category = attrs.get('category')
        transaction_type = attrs.get('transaction_type')

        if self.instance is not None:
            if category is None:
                category = self.instance.category
            if transaction_type is None:
                transaction_type = self.instance.transaction_type

        if (
            category is not None
            and transaction_type is not None
            and category.category_type != transaction_type
        ):
            raise serializers.ValidationError({
                'transaction_type':
                    'Jenis transaksi harus sama dengan jenis kategori'
            })

        return attrs