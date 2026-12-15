from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models






# Create your models here.
class Category(models.Model):
    class CategoryType(models.TextChoices):
        INCOME = 'IN', 'Income'
        EXPENSE = 'EX', 'Expense'

    name = models.CharField(max_length=100)
    category_type = models.CharField(
        max_length=2,
        choices=CategoryType.choices,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'categories'
        ordering = ['name']

    def __str__(self):
        return self.name
            
class Transaction(models.Model):
    class TransactionType(models.TextChoices):
        INCOME ='IN','Income'
        EXPENSE='EX','Expense'

    user=models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='transactions'
    )

    category =models.ForeignKey(
        Category,
        on_delete =models.PROTECT,
        related_name='transactions'
    )

    title = models.CharField(max_length=200)
    transaction_type = models.CharField(
        max_length=2,
        choices=TransactionType.choices,
    )

    amount = models.DecimalField(
        max_digits=15,
        decimal_places=2
    )

    quantity = models.PositiveIntegerField(
        default=1,
        validators=[MinValueValidator(1, message='Jumlah barang minimal 1.')],
    )

    description =models.TextField(blank =True,null=True)
    transaction_date=models.DateField()


    created_at=models.DateTimeField(auto_now_add=True)
    updated_at=models.DateTimeField(auto_now=True)



    class Meta:
        db_table ='transactions'
        ordering=['-transaction_date','-created_at']
        constraints = [
            models.CheckConstraint(
                condition=models.Q(quantity__gte=1),
                name='transactions_quantity_positive',
            ),
        ]

    def __str__(self):
        return self.title