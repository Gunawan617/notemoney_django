from django.contrib import admin
from .models import Category,Transaction

# Register your models here.

@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display =('id','name','category_type','created_at')
    list_filter =('category_type',)
    search_fields=('name',)


@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display =(
     'id',
     'user',
     'title',
     'category',
     'amount',
     'quantity',
     'transaction_date'


    )

    list_filter=('category','transaction_date')
    search_fields=('title',)